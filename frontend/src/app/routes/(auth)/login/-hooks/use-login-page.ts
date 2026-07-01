import { useMutation } from '@tanstack/react-query'
import { useRouter, useSearch } from '@tanstack/react-router'
import z from 'zod'

import { useForm } from '@/components/form/hooks'
import { MIN_PASSWORD_LENGTH, MIN_USERNAME_LENGTH } from '@/constants/validation'
import { getAuthMeOptions, postAuthLoginMutation } from '@/generated/@tanstack/react-query.gen'
import { queryClient } from '@/lib/query-client'
import { useI18n } from '@/providers/i18n-provider'

const LoginFormSchema = z.object({
  identity: z.string().min(MIN_USERNAME_LENGTH, 'validation.username-or-email.min'),
  password: z.string().min(MIN_PASSWORD_LENGTH, 'validation.password.min'),
})
export type LoginFormData = z.infer<typeof LoginFormSchema>

const loginFormDefaultValues = {
  identity: '',
  password: '',
}

export function useLoginPage() {
  const router = useRouter()
  const i18n = useI18n()
  const { redirectTo } = useSearch({ from: '/(auth)/login/' })

  const loginMutation = useMutation(postAuthLoginMutation())

  const form = useForm({
    defaultValues: loginFormDefaultValues,
    validators: { onChange: LoginFormSchema },
    onSubmit: async ({ value }) => {
      await loginMutation.mutateAsync({ body: value })

      await queryClient.invalidateQueries(getAuthMeOptions())
      await router.invalidate()
    },
  })

  return {
    form,
    mutations: {
      login: loginMutation,
    },
    state: {
      redirectTo,
    },
    features: {
      i18n,
    },
  }
}
