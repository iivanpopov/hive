import { useMutation } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import z from 'zod'

import { useForm } from '@/components/form/hooks'
import { getCommunitiesJoinedOptions, postCommunitiesJoinByTokenMutation } from '@/generated/@tanstack/react-query.gen'
import { parseInvitationToken } from '@/lib/invitations'
import { queryClient } from '@/lib/query-client'
import { useI18n } from '@/providers/i18n-provider'

const JoinCommunitySchema = z.object({
  token: z
    .string()
    .trim()
    .transform(parseInvitationToken)
    .pipe(z.string().length(16, 'validation.invite-token.invalid')),
})

const formDefaultValues = {
  token: '',
}

interface UseJoinCommunityDialogContentParams {
  onClose: () => void
}

export function useJoinCommunityDialogContent({ onClose }: UseJoinCommunityDialogContentParams) {
  const i18n = useI18n()
  const router = useRouter()

  const joinCommunityMutation = useMutation(postCommunitiesJoinByTokenMutation())

  const form = useForm({
    defaultValues: formDefaultValues,
    validators: { onChange: JoinCommunitySchema },
    onSubmit: async ({ value, formApi }) => {
      const mutation = await joinCommunityMutation.mutateAsync({
        path: value,
      })

      formApi.reset()
      onClose()

      await queryClient.invalidateQueries(getCommunitiesJoinedOptions())

      router.navigate({
        to: '/c/$communityId',
        params: {
          communityId: mutation.community.id,
        },
      })
    },
  })

  return {
    form,
    features: {
      i18n,
    },
  }
}
