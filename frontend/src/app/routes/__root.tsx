import { createRootRouteWithContext, HeadContent, Outlet } from '@tanstack/react-router'
import { Loader } from 'lucide-react'

import type { GetAuthMeResponse } from '@/generated/types.gen'

import { getAuthMeOptions } from '@/generated/@tanstack/react-query.gen'
import { queryClient } from '@/lib/query-client'

interface RootRouteContext {
  user: GetAuthMeResponse['user'] | null
}

export const Route = createRootRouteWithContext<RootRouteContext>()({
  component: Root,
  pendingComponent: RootLoading,
  head: () => ({
    meta: [{ title: 'Hive' }],
  }),
  beforeLoad: async () => {
    const query = await queryClient.ensureQueryData(getAuthMeOptions({
      meta: {
        toast: false,
      },
    })).catch(() => null)

    return query?.user ? query : { user: null }
  },
})

function Root() {
  return (
    <>
      <HeadContent />
      <Outlet />
    </>
  )
}

function RootLoading() {
  return (
    <>
      <HeadContent />
      <div className="flex h-screen items-center justify-center">
        <Loader className="animate-spin" />
      </div>
    </>
  )
}
