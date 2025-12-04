// This file contains intentional cache anti-patterns for testing

import { cookies, headers, connection } from 'next/headers'

// ❌ Error: "use cache" after cookies() - dynamic context
export async function BadExample1() {
  const cookieStore = await cookies()

  const data = await getData()
  return <div>{JSON.stringify(data)}</div>
}

async function getData() {
  'use cache' // This won't work!
  return fetch('https://api.example.com/data').then(r => r.json())
}

// ❌ Error: "use cache: private" without Suspense
export async function BadExample2() {
  return <PrivateComponent />
}

async function PrivateComponent() {
  'use cache: private'

  const session = (await cookies()).get('session')?.value
  return <div>User: {session}</div>
}
