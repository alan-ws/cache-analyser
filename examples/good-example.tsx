// This file shows correct cache usage

import { Suspense } from 'react'
import { cookies, connection } from 'next/headers'

// ✅ Good: Static data with long cache
async function getProducts() {
  'use cache'
  // cacheTag('products')
  // cacheLife('days')

  return fetch('https://api.example.com/products')
}

// ✅ Good: Dynamic shared data with remote cache
async function ProductPrice({ productId }: { productId: string }) {
  await connection() // Makes dynamic

  const price = await getPrice(productId)
  return <div>Price: ${price}</div>
}

async function getPrice(id: string) {
  'use cache: remote'
  // cacheTag(`price-${id}`)
  // cacheLife({ expire: 300 }) // 5 minutes

  return fetch(`https://api.example.com/prices/${id}`)
}

// ✅ Good: Private cache with Suspense
export async function UserDashboard() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <UserData />
    </Suspense>
  )
}

async function UserData() {
  'use cache: private'
  // cacheLife({ expire: 60 })

  const session = (await cookies()).get('session')?.value
  const data = await fetch(`https://api.example.com/users/${session}`)

  return <div>{JSON.stringify(data)}</div>
}
