import { I18nText } from '@/components/i18n'
import { Button } from '@/components/ui/button'
import { DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'

import { useCreateCommunityDialogContent } from './hooks/use-create-community-dialog-content'

interface CreateCommunityDialogContentProps {
  onBack: () => void
  onClose: () => void
}

export function CreateCommunityDialogContent({ onBack, onClose }: CreateCommunityDialogContentProps) {
  const { features, form } = useCreateCommunityDialogContent({ onClose })

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          <I18nText id="dialog.create-community.title" />
        </DialogTitle>
      </DialogHeader>
      <form
        id="create-community-form"
        onSubmit={(e) => {
          e.preventDefault()
          form.handleSubmit()
        }}
      >
        <form.AppField name="name">
          {field => (
            <field.Input
              label={features.i18n.t('input.community-name.label')}
              error={features.i18n.t(field.state.meta.errors)}
            />
          )}
        </form.AppField>
      </form>
      <DialogFooter className="flex justify-between!">
        <Button
          variant="secondary"
          onClick={onBack}
        >
          <I18nText id="button.back" />
        </Button>
        <form.Subscribe selector={state => state.isSubmitting}>
          {isSubmitting => (
            <Button
              form="create-community-form"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting && <Spinner />}
              <I18nText id="button.create-community" />
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </>
  )
}
