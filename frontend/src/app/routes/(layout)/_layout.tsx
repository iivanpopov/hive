import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { HomeIcon } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { getCommunitiesJoinedOptions } from '@/generated/@tanstack/react-query.gen'
import { queryClient } from '@/lib/query-client'

import { CommunityList, CommunityListLoading, CurrentUser, CurrentUserLoading } from './-components'
import { AddCommunityDialog } from './-features/add-community-dialog'

export const Route = createFileRoute('/(layout)/_layout')({
  component: Layout,
  pendingComponent: LayoutLoading,
  beforeLoad: ({ context, location }) => {
    if (!context.user) {
      throw redirect({
        to: '/login',
        search: () => ({
          redirectTo: location.pathname,
        }),
      })
    }
  },
  loader: () => queryClient.ensureQueryData(getCommunitiesJoinedOptions()),
})

function Layout() {
  return (
    <div className="relative flex h-screen w-screen p-4 pl-0">
      <div className="flex h-full w-20 flex-col items-center">
        <Link
          to="/"
          className={buttonVariants({ size: 'icon-lg', variant: 'secondary' })}
        >
          <HomeIcon />
        </Link>

        <Separator className="mt-4 w-8!" />

        <CommunityList />

        <div className="mt-4">
          <AddCommunityDialog />
        </div>
      </div>

      <div className="size-full rounded-xl border border-border">
        <Outlet />
      </div>

      <CurrentUser />
    </div>
  )
}

function LayoutLoading() {
  return (
    <div className="relative flex h-screen w-screen p-4 pl-0">
      <div className="flex h-full w-20 flex-col items-center gap-4">
        <Link
          to="/"
          className={buttonVariants({ size: 'icon-lg', variant: 'secondary' })}
        >
          <HomeIcon />
        </Link>

        <Separator className="w-8!" />

        <CommunityListLoading />
      </div>

      <div className="size-full rounded-xl border border-border">
        <Outlet />
      </div>

      <CurrentUserLoading />
    </div>
  )
}
