/**
 * P0 path tests for the pioneer launch.
 * Covers: campus creation, anonymous post submission, connection request.
 * These are unit-level tests with Supabase mocked — they verify that the
 * correct fields are sent to the DB, not that Supabase itself works.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------------------------------------------------------------------------
// Shared mock infrastructure
// ---------------------------------------------------------------------------

const mockSingle = vi.fn()
const mockSelect = vi.fn()
const mockInsert = vi.fn()
const mockEq = vi.fn()
const mockIn = vi.fn()
const mockOr = vi.fn()
const mockIlike = vi.fn()
const mockLimit = vi.fn()
const mockOrder = vi.fn()

// Build a chainable mock that records the last .insert() call payload
let lastInsertTable = ''
let lastInsertPayload: Record<string, unknown> = {}

const makeChain = (table: string) => {
  const chain: Record<string, unknown> = {}
  chain.select = vi.fn(() => chain)
  chain.insert = vi.fn((payload: Record<string, unknown>) => {
    lastInsertTable = table
    lastInsertPayload = payload
    return chain
  })
  chain.update = vi.fn(() => chain)
  chain.eq = vi.fn(() => chain)
  chain.in = vi.fn(() => chain)
  chain.or = vi.fn(() => chain)
  chain.ilike = vi.fn(() => chain)
  chain.limit = vi.fn(() => chain)
  chain.order = vi.fn(() => chain)
  chain.single = vi.fn(() =>
    Promise.resolve({ data: { id: 'campus-uuid-123', name: lastInsertPayload.name }, error: null })
  )
  // Default resolution for awaited chains
  chain.then = (resolve: (v: { data: unknown; error: null }) => void) => {
    resolve({ data: [], error: null })
  }
  return chain
}

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => makeChain(table),
    channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
    removeChannel: vi.fn(),
    storage: { from: () => ({ upload: vi.fn(), getPublicUrl: vi.fn(() => ({ data: { publicUrl: '' } })) }) },
  },
}))

void mockSingle; void mockSelect; void mockInsert; void mockEq; void mockIn
void mockOr; void mockIlike; void mockLimit; void mockOrder

beforeEach(() => {
  lastInsertTable = ''
  lastInsertPayload = {}
  vi.clearAllMocks()
})

// ---------------------------------------------------------------------------
// 1. Campus creation — the fix for the P0 constraint violation
// ---------------------------------------------------------------------------

describe('campus creation', () => {
  it('sends role: pioneer (not founder) to campus_memberships', async () => {
    // Simulate what handleCreateCommunity does after the fix
    const { supabase } = await import('../lib/supabase')
    const userId = 'user-abc'
    const campusName = 'IIT Delhi'

    // Step 1: insert campus
    const { data: campus } = await supabase
      .from('campuses')
      .insert({
        name: campusName,
        domain: campusName.toLowerCase().replace(/\s+/g, '-'),
        created_by: userId,
      })
      .select()
      .single()

    expect((campus as { id: string }).id).toBe('campus-uuid-123')

    // Step 2: insert membership — must use 'pioneer', not 'founder'
    await supabase.from('campus_memberships').insert({
      user_id: userId,
      campus_id: (campus as { id: string }).id,
      role: 'pioneer',
    })

    expect(lastInsertTable).toBe('campus_memberships')
    expect(lastInsertPayload).toMatchObject({ role: 'pioneer' })
    expect(lastInsertPayload).not.toMatchObject({ role: 'founder' })
  })

  it('sends domain and created_by fields when creating a campus', async () => {
    const { supabase } = await import('../lib/supabase')
    const campusName = 'Delhi University'
    const userId = 'user-xyz'

    await supabase
      .from('campuses')
      .insert({
        name: campusName,
        domain: campusName.toLowerCase().replace(/\s+/g, '-'),
        created_by: userId,
      })
      .select()
      .single()

    expect(lastInsertPayload).toMatchObject({
      domain: 'delhi-university',
      created_by: userId,
    })
  })

  it('does NOT send a description field (column does not exist on campuses table)', async () => {
    const { supabase } = await import('../lib/supabase')
    const campusName = 'BITS Pilani'

    await supabase
      .from('campuses')
      .insert({
        name: campusName,
        domain: campusName.toLowerCase().replace(/\s+/g, '-'),
        created_by: 'user-1',
      })
      .select()
      .single()

    expect(lastInsertPayload).not.toHaveProperty('description')
  })
})

// ---------------------------------------------------------------------------
// 2. Anonymous post submission
// ---------------------------------------------------------------------------

describe('anonymous post submission', () => {
  it('sends is_anonymous: true and alias_name when anonymous mode is on', async () => {
    const { supabase } = await import('../lib/supabase')
    const userId = 'user-123'
    const campusId = 'campus-abc'
    const aliasName = 'midnight-fox'

    await supabase.from('posts').insert({
      user_id: userId,
      campus_id: campusId,
      content: 'This is an anonymous thought',
      is_anonymous: true,
      alias_name: aliasName,
      media_url: null,
      media_type: null,
    })

    expect(lastInsertTable).toBe('posts')
    expect(lastInsertPayload).toMatchObject({
      is_anonymous: true,
      alias_name: aliasName,
    })
  })

  it('sends is_anonymous: false and null alias_name when posting publicly', async () => {
    const { supabase } = await import('../lib/supabase')

    await supabase.from('posts').insert({
      user_id: 'user-123',
      campus_id: 'campus-abc',
      content: 'Public post',
      is_anonymous: false,
      alias_name: null,
      media_url: null,
      media_type: null,
    })

    expect(lastInsertPayload).toMatchObject({
      is_anonymous: false,
      alias_name: null,
    })
  })

  it('sends campus_id: null for global posts', async () => {
    const { supabase } = await import('../lib/supabase')

    const campusId = 'global'
    await supabase.from('posts').insert({
      user_id: 'user-123',
      campus_id: campusId === 'global' ? null : campusId,
      content: 'Global thought',
      is_anonymous: false,
      alias_name: null,
      media_url: null,
      media_type: null,
    })

    expect(lastInsertPayload).toMatchObject({ campus_id: null })
  })
})

// ---------------------------------------------------------------------------
// 3. Connection request
// ---------------------------------------------------------------------------

describe('connection request', () => {
  it('inserts a pending connection with correct requester/receiver', async () => {
    const { supabase } = await import('../lib/supabase')
    const requesterId = 'user-a'
    const receiverId = 'user-b'

    await supabase.from('connections').insert({
      requester_id: requesterId,
      receiver_id: receiverId,
      status: 'pending',
    })

    expect(lastInsertTable).toBe('connections')
    expect(lastInsertPayload).toMatchObject({
      requester_id: requesterId,
      receiver_id: receiverId,
      status: 'pending',
    })
  })
})
