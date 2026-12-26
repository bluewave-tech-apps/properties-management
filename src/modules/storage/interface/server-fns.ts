import { createServerFn } from '@tanstack/react-start'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getAuthEnv } from '@/core/env'
import { requireAuthenticatedContext } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { recordAuditEvent } from '@/modules/audit/application/audit-service'
import { AppError } from '@/shared'

const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'video/mp4',
  'video/webm',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
])
const MAX_IMAGE_DOC_BYTES = 25 * 1024 * 1024 // 25 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024 // 100 MB
const ORG_BUCKET = 'org-assets'
const PROPERTY_DOCS_BUCKET = 'property-docs'
const PROPERTY_MEDIA_PUBLIC_BUCKET = 'property-media-public'

const PROPERTY_DOC_ENTITIES = new Set([
  'property_document',
  'building_document',
  'unit_document',
  'valuation_report',
  'agreement_document',
  'owner_document',
  'transfer_document',
  'joint_group_document',
])
const PROPERTY_MEDIA_ENTITIES = new Set(['property_media', 'building_media', 'unit_media'])

function resolveBucket(entityType: string, isPublic?: boolean): { bucket: string; publicBucket: boolean } {
  if (PROPERTY_DOC_ENTITIES.has(entityType)) {
    return { bucket: PROPERTY_DOCS_BUCKET, publicBucket: false }
  }
  if (PROPERTY_MEDIA_ENTITIES.has(entityType) && isPublic) {
    return { bucket: PROPERTY_MEDIA_PUBLIC_BUCKET, publicBucket: true }
  }
  return { bucket: ORG_BUCKET, publicBucket: false }
}

function getAdminStorageClient() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getAuthEnv()
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    throw AppError.internal('SUPABASE_SERVICE_ROLE_KEY is required for file storage operations.')
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export const createSignedUploadUrlFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      fileName: z.string().min(1).max(200),
      mimeType: z.string().min(1),
      sizeBytes: z.number().int().positive().max(MAX_VIDEO_BYTES),
      entityType: z.enum([
        'company_logo',
        'company_document',
        'employee_photo',
        'user_avatar',
        'property_document',
        'property_media',
        'building_document',
        'building_media',
        'unit_document',
        'unit_media',
        'valuation_report',
        'agreement_document',
        'owner_document',
        'transfer_document',
        'joint_group_document',
      ]),
      entityId: z.string().uuid().optional(),
      isPublic: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireAuthenticatedContext()
    if (!ALLOWED_MIME.has(data.mimeType)) {
      throw AppError.validation(
        'Unsupported file type. Allowed: PNG, JPEG, WebP, SVG, PDF, DOC/DOCX, XLS/XLSX, MP4, WebM.',
      )
    }
    const isVideo = data.mimeType.startsWith('video/')
    if (!isVideo && data.sizeBytes > MAX_IMAGE_DOC_BYTES) {
      throw AppError.validation('Maximum file size for images and documents is 25 MB.')
    }

    const { bucket, publicBucket } = resolveBucket(data.entityType, data.isPublic)
    const safeName = data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const scopeFolder = ctx.activeCompanyId ?? 'platform'
    const storagePath = `${scopeFolder}/${data.entityType}/${crypto.randomUUID()}-${safeName}`

    const supabase = getAdminStorageClient()
    await supabase.storage.createBucket(bucket, { public: publicBucket }).catch(() => undefined)
    const { data: signed, error } = await supabase.storage
      .from(bucket)
      .createSignedUploadUrl(storagePath)

    if (error || !signed) {
      throw AppError.internal(error?.message ?? 'Failed to create signed upload URL.')
    }

    const attachment = await withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) =>
        tx.fileAttachment.create({
          data: {
            companyId: ctx.activeCompanyId,
            storageBucket: bucket,
            storagePath,
            fileName: data.fileName,
            mimeType: data.mimeType,
            sizeBytes: BigInt(data.sizeBytes),
            entityType: data.entityType,
            entityId: data.entityId ?? null,
            uploadedByUserId: ctx.userProfileId,
            isPublic: PROPERTY_DOC_ENTITIES.has(data.entityType) ? false : Boolean(data.isPublic),
          },
        }),
    )

    return {
      attachmentId: attachment.id,
      bucket,
      storagePath,
      uploadUrl: signed.signedUrl,
      token: signed.token,
    }
  })

export const getSignedReadUrlFn = createServerFn({ method: 'GET' })
  .validator(z.object({ attachmentId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const ctx = await requireAuthenticatedContext()
    const attachment = await withRlsContext(
      {
        userProfileId: ctx.userProfileId,
        companyId: ctx.activeCompanyId,
        isPlatformAdmin: ctx.isPlatformAdmin,
      },
      async (tx) => {
        const found = await tx.fileAttachment.findUnique({ where: { id: data.attachmentId } })
        if (!found) return null
        if (PROPERTY_DOC_ENTITIES.has(found.entityType)) {
          await recordAuditEvent(tx, {
            companyId: found.companyId ?? ctx.activeCompanyId,
            actorUserProfileId: ctx.userProfileId,
            actorEmail: ctx.email,
            action: 'owners.document.download',
            module: 'owners',
            entityType: found.entityType,
            entityId: found.entityId ?? found.id,
            newValues: { attachmentId: found.id, fileName: found.fileName, bucket: found.storageBucket },
          })
        }
        return found
      },
    )
    if (!attachment) throw AppError.notFound('Attachment not found.')

    const supabase = getAdminStorageClient()
    const { data: signed, error } = await supabase.storage
      .from(attachment.storageBucket)
      .createSignedUrl(attachment.storagePath, 300)

    if (error || !signed) {
      throw AppError.internal(error?.message ?? 'Failed to create signed read URL.')
    }

    return {
      url: signed.signedUrl,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
    }
  })
