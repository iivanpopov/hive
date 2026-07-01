import { I18nText } from '@/components/i18n'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

import type { AddCommunityDialogScreen } from '../../types'

interface AddCommunityDialogContentProps {
  onSelectScreen: (screen: AddCommunityDialogScreen) => void
}

export function AddCommunityDialogContent({ onSelectScreen }: AddCommunityDialogContentProps) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          <I18nText id="dialog.add-community.title" />
        </DialogTitle>
        <DialogDescription>
          <I18nText id="dialog.add-community.description" />
        </DialogDescription>
      </DialogHeader>

      <DialogFooter>
        <Button
          className="w-1/2"
          onClick={() => onSelectScreen('create')}
        >
          <I18nText id="button.create" />
        </Button>
        <Button
          className="w-1/2"
          onClick={() => onSelectScreen('join')}
        >
          <I18nText id="button.join" />
        </Button>
      </DialogFooter>
    </>
  )
}
