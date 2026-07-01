import { useMutation } from '@tanstack/react-query'
import { useRouter, useSearch } from '@tanstack/react-router'
import z from 'zod'

import { useForm } from '@/components/form/hooks'
import {
  MIN_PASSWORD_LENGTH,
  MIN_USERNAME_LENGTH,
} from '@/constants/validation'
import { getAuthMeOptions, postAuthRegisterMutation } from '@/generated/@tanstack/react-query.gen'
import { queryClient } from '@/lib/query-client'
import { EmailSchema } from '@/lib/zod'
import { useI18n } from '@/providers/i18n-provider'

const RegisterFormSchema = z.object({
  email: EmailSchema,
  username: z
    .string()
    .min(MIN_USERNAME_LENGTH, 'validation.username.min'),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, 'validation.password.min'),
  confirmPassword: z
    .string()
    .min(MIN_PASSWORD_LENGTH, 'validation.password.min'),
}).superRefine((data, ctx) => {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({
      path: ['confirmPassword'],
      message: 'validation.passwords.mismatch',
      code: 'custom',
    })
    ctx.addIssue({
      path: ['password'],
      message: 'validation.passwords.mismatch',
      code: 'custom',
    })
  }
})
export type RegisterFormData = z.infer<typeof RegisterFormSchema>

const registerFormDefaultValues = {
  email: '',
  username: '',
  password: '',
  confirmPassword: '',
}

export function useRegisterPage() {
  const i18n = useI18n()
  const router = useRouter()
  const { redirectTo } = useSearch({ from: '/(auth)/register/' })

  const registerMutation = useMutation(postAuthRegisterMutation())

  const form = useForm({
    defaultValues: registerFormDefaultValues,
    validators: { onChange: RegisterFormSchema },
    onSubmit: async ({ value }) => {
      await registerMutation.mutateAsync({ body: value })

      await queryClient.invalidateQueries(getAuthMeOptions())
      await router.invalidate()
    },
  })

  return {
    form,
    mutations: {
      register: registerMutation,
    },
    state: {
      redirectTo,
    },
    features: {
      i18n,
    },
  }
}
