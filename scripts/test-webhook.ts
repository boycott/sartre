import { createClient } from '@supabase/supabase-js'
import { createHmac } from 'node:crypto'

const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY
const WEBHOOK_URL = 'http://localhost:3000/api/webhooks/payment'
const SIGNATURE_KEY = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_KEY (preferably SERVICE_KEY)')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function main() {
  console.log('Connecting to Supabase...')
  // 1. Find a target session
  const { data: sessions, error } = await supabase
    .from('Session')
    .select('*')
    .eq('paid', false)
    .limit(1)

  if (error) {
    console.error('Error fetching sessions:', error)
    return
  }

  if (!sessions || sessions.length === 0) {
    console.log('No unpaid sessions found. Creating a dummy session...')

    // Find a user
    const { data: users, error: userError } = await supabase.auth.admin.listUsers()
    if (userError || !users.users.length) {
      console.error('No users found to attach session to. Cannot test.', userError)
      return
    }

    const userId = users.users[0].id

    // Create session
    const { data: newSession, error: createError } = await supabase
      .from('Session')
      .insert({
        user_id: userId,
        start_time: new Date().toISOString(),
        end_time: new Date(Date.now() + 3600000).toISOString(),
        cost: 50.00,
        paid: false,
        attendance: 'scheduled'
      })
      .select()
      .single()

    if (createError || !newSession) {
      console.error('Failed to create dummy session:', createError)
      return
    }

    console.log(`Created dummy session: ${newSession.id}`)

    // Use this session
    await runTest(newSession.id, true) // true = delete after test
    return
  }

  const session = sessions[0]
  console.log(`Testing with existing session ID: ${session.id}`)
  await runTest(session.id, false)
}

async function runTest(sessionId: string, shouldDelete: boolean) {
  // 2. Prepare payload
  const payload = JSON.stringify({
    type: 'payment.updated',
    data: {
      object: {
        payment: {
          description: sessionId
        }
      }
    }
  })

  // 3. Generate signature
  let headers: Record<string, string> = {
    'Content-Type': 'application/json'
  }

  if (SIGNATURE_KEY) {
    const url = WEBHOOK_URL
    const hmac = createHmac('sha256', SIGNATURE_KEY)
    hmac.update(url + payload)
    const signature = hmac.digest('base64')
    headers['x-square-hmac-sha256'] = signature
    console.log('Generated signature for URL:', url)
  } else {
    console.warn('No signature key provided, sending without signature')
  }

  // 4. Send Webhook
  console.log(`Sending webhook to ${WEBHOOK_URL}...`)
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: payload
    })

    if (!response.ok) {
      console.error('Webhook failed:', response.status, await response.text())
      if (shouldDelete) await deleteSession(sessionId)
      return
    }
    console.log('Webhook sent successfully.')
  } catch (e) {
    console.error('Failed to send webhook request. Is the server running?', e)
    if (shouldDelete) await deleteSession(sessionId)
    return
  }

  // 5. Verify update
  console.log('Waiting for DB update...')
  await new Promise(r => setTimeout(r, 2000))

  const { data: updatedSession } = await supabase
    .from('Session')
    .select('paid')
    .eq('id', sessionId)
    .single()

  if (updatedSession?.paid) {
    console.log('SUCCESS: Session marked as paid!')
  } else {
    console.error('FAILURE: Session was not marked as paid.')
  }

  // 6. Cleanup
  if (shouldDelete) {
    await deleteSession(sessionId)
  } else if (updatedSession?.paid) {
    // Revert existing session
    await supabase.from('Session').update({ paid: false }).eq('id', sessionId)
    console.log('Reverted session status.')
  }
}

async function deleteSession(id: string) {
  const { error } = await supabase.from('Session').delete().eq('id', id)
  if (error) console.error('Failed to delete dummy session:', error)
  else console.log('Deleted dummy session.')
}

main()
