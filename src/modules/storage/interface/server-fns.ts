import { createServerFn } from '@tanstack/react-start'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getAuthEnv } from '@/core/env'
import { requireAuthenticatedContext } from '@/core/auth/supabase-server'
import { withRlsContext } from '@/core/db/rls-context'
import { AppError } from '@/shared'

const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
])
const MAX_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB
const DEFAULT_BUCKET = 'org-assets'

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
      sizeBytes: z.number().int().positive().max(MAX_SIZE_BYTES),
      entityType: z.enum(['company_logo', 'company_document', 'employee_photo', 'user_avatar']),
      entityId: z.string().uuid().optional(),
      isPublic: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const ctx = await requireAuthenticatedContext()
    if (!ALLOWED_MIME.has(data.mimeType)) {
      throw AppError.validation('Unsupported file type. Allowed: PNG, JPEG, WebP, SVG, PDF.')
    }

    const safeName = data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const scopeFolder = ctx.activeCompanyId ?? 'platform'
    const storagePath = `${scopeFolder}/${data.entityType}/${crypto.randomUUID()}-${safeName}`

    const supabase = getAdminStorageClient()
    // Ensure bucket exists lazily
    await supabase.storage.createBucket(DEFAULT_BUCKET, { public: false }).catch(() => undefined)
    const { data: signed, error } = await supabase.storage
      .from(DEFAULT_BUCKET)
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
            storageBucket: DEFAULT_BUCKET,
            storagePath,
            fileName: data.fileName,
            mimeType: data.mimeType,
            sizeBytes: BigInt(data.sizeBytes),
            entityType: data.entityType,
            entityId: data.entityId ?? null,
            uploadedByUserId: ctx.userProfileId,
            isPublic: data.isPublic ?? false,
          },
        }),
    )

    return {
      attachmentId: attachment.id,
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
      async (tx) => tx.fileAttachment.findUnique({ where: { id: data.attachmentId } }),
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
