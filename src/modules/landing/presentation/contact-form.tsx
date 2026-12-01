import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ContactMessageSchema  } from '@/modules/contacts/application/contact-schema'
import type {ContactMessageInput} from '@/modules/contacts/application/contact-schema';
import { submitContactMessageFn } from '@/modules/contacts/interface/server-fns'

export function ContactForm() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactMessageInput>({
    resolver: zodResolver(ContactMessageSchema),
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
        <Label htmlFor="contact-name">Name</Label>
        <Input id="contact-name" aria-invalid={!!errors.name} {...register('name')} />
        {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-email">Email</Label>
        <Input id="contact-email" type="email" aria-invalid={!!errors.email} {...register('email')} />
        {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-phone">Phone (optional)</Label>
        <Input id="contact-phone" {...register('phone')} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-message">Message</Label>
        <Textarea id="contact-message" aria-invalid={!!errors.message} {...register('message')} />
        {errors.message && <p className="text-xs text-red-600">{errors.message.message}</p>}
      </div>
      <Button type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Send message'}
      </Button>
      {status === 'sent' && <p role="status" className="text-sm text-emerald-700">Thanks! We will be in touch shortly.</p>}
      {status === 'error' && <p role="alert" className="text-sm text-red-600">Could not send your message. Please try again.</p>}
    </form>
  )
}
