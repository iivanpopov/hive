import type { ReactNode } from 'react'

import { PlusIcon } from 'lucide-react'
import { useState } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { useDisclosure } from '@/hooks/use-disclosure'

import type { AddCommunityDialogScreen } from './types'

import { AddCommunityDialogContent, CreateCommunityDialogContent, JoinCommunityDialog } from './components/index'

export function AddCommunityDialog() {
  const [screen, setScreen] = useState<AddCommunityDialogScreen>('add')
  const dialog = useDisclosure(false, { onOpen: () => setScreen('add') })

  const screens: Record<AddCommunityDialogScreen, ReactNode> = {
    add: <AddCommunityDialogContent onSelectScreen={setScreen} />,
    join: <JoinCommunityDialog onBack={() => setScreen('add')} onClose={dialog.close} />,
    create: <CreateCommunityDialogContent onBack={() => setScreen('add')} onClose={dialog.close} />,
  }

  return (
    <Dialog open={dialog.opened} onOpenChange={dialog.toggle}>
      <DialogTrigger className={buttonVariants({ size: 'icon-lg', variant: 'secondary' })}>
        <PlusIcon />
      </DialogTrigger>
      <DialogContent>
        {screens[screen]}
      </DialogContent>
    </Dialog>
  )
}
