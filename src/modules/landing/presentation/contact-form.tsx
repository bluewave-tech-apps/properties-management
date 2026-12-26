import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { translateValidationMessage } from '@/core/i18n/zod-i18n'
import { submitContactMessageFn } from '@/modules/contacts/interface/server-fns'

const ContactFormSchema = z.object({
  name: z.string().trim().min(1, 'validation:nameRequired').max(120),
  email: z.string().trim().email('validation:emailRequired').max(200),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  message: z.string().trim().min(1, 'validation:messageRequired').max(4000),
})

type ContactFormValues = z.infer<typeof ContactFormSchema>

export function ContactForm() {
  const { t } = useTranslation(['public', 'validation'])
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(ContactFormSchema),
    defaultValues: { name: '', email: '', phone: '', message: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    setStatus('sending')
    const result = await submitContactMessageFn({ data: values })
    if (result.ok) {
      reset()
      setStatus('sent')
    } else {
      setStatus('error')
    }
  })

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="contact-name">{t('contact.form.nameLabel')}</Label>
        <Input
          id="contact-name"
          placeholder={t('contact.form.namePlaceholder')}
          aria-invalid={!!errors.name}
          {...register('name')}
        />
        {errors.name && (
          <p className="text-xs text-red-600">
            {translateValidationMessage(errors.name.message, t)}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-email">{t('contact.form.emailLabel')}</Label>
        <Input
          id="contact-email"
          type="email"
          dir="ltr"
          placeholder={t('contact.form.emailPlaceholder')}
          aria-invalid={!!errors.email}
          {...register('email')}
        />
        {errors.email && (
          <p className="text-xs text-red-600">
            {translateValidationMessage(errors.email.message, t)}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-phone">{t('contact.form.phoneLabel')}</Label>
        <Input
          id="contact-phone"
          dir="ltr"
          placeholder={t('contact.form.phonePlaceholder')}
          {...register('phone')}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-message">{t('contact.form.messageLabel')}</Label>
        <Textarea
          id="contact-message"
          placeholder={t('contact.form.messagePlaceholder')}
          aria-invalid={!!errors.message}
          {...register('message')}
        />
        {errors.message && (
          <p className="text-xs text-red-600">
            {translateValidationMessage(errors.message.message, t)}
          </p>
        )}
      </div>
      <Button type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? t('contact.form.sending') : t('contact.form.submit')}
      </Button>
      {status === 'sent' && (
        <p role="status" className="text-sm text-cobalt">
          {t('contact.form.successBody')}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="text-sm text-red-600">
          {t('contact.form.errorFallback')}
        </p>
      )}
    </form>
  )
}
