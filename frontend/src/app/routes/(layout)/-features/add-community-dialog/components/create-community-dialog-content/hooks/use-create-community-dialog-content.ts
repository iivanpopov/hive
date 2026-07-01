import { useMutation } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import z from 'zod'

import { useForm } from '@/components/form/hooks'
import { COMMUNITY_NAME_MAX_LENGTH, COMMUNITY_NAME_MIN_LENGTH } from '@/constants/validation'
import { getCommunitiesJoinedOptions, postCommunitiesMutation } from '@/generated/@tanstack/react-query.gen'
import { queryClient } from '@/lib/query-client'
import { useI18n } from '@/providers/i18n-provider/use-i18n'

const CreateCommunitySchema = z.object({
  name: z
    .string()
    .min(COMMUNITY_NAME_MIN_LENGTH, 'validation.community-name.min')
    .max(COMMUNITY_NAME_MAX_LENGTH, 'validation.community-name.max'),
})

const formDefaultValues = {
  name: '',
}

interface UseCreateCommunityDialogContentParams {
  onClose: () => void
}

export function useCreateCommunityDialogContent({ onClose }: UseCreateCommunityDialogContentParams) {
  const i18n = useI18n()
  const router = useRouter()

  const createCommunityMutation = useMutation(postCommunitiesMutation())

  const form = useForm({
    defaultValues: formDefaultValues,
    validators: { onChange: CreateCommunitySchema },
    onSubmit: async ({ value, formApi }) => {
      const { community } = await createCommunityMutation.mutateAsync({
        body: value,
      })

      onClose()
      formApi.reset()

      router.navigate({
        to: '/c/$communityId',
        params: {
          communityId: community.id,
        },
      })

      queryClient.invalidateQueries(getCommunitiesJoinedOptions())
    },
  })

  return {
    form,
    features: {
      i18n,
    },
  }
}
