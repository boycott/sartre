import { defineEventHandler, readRawBody, getHeader, createError } from 'h3'
import { createHmac } from 'node:crypto'
import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const signatureKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY

  if (!signatureKey) {
    console.warn('SQUARE_WEBHOOK_SIGNATURE_KEY is not set, skipping signature verification')
    // In production, you should probably throw an error here
  }

  const signature = getHeader(event, 'x-square-hmac-sha256')
  const body = await readRawBody(event)

  // Verify Signature if key is present
  if (signatureKey && signature && body) {
    // Note: Square signs the full URL + body. 
    // Constructing the full URL correctly inside a container/proxy can be tricky.
    // For this implementation, we will assume the host header is correct or 
    // we might need to configure the public URL in env vars.
    // For now, let's try to construct it from the request.

    const protocol = getHeader(event, 'x-forwarded-proto') || 'https'
    const host = getHeader(event, 'host')
    const url = `${protocol}://${host}${event.path}`

    const hmac = createHmac('sha256', signatureKey)
    hmac.update(url + body)
    const digest = hmac.digest('base64')

    if (digest !== signature) {
      // For development/testing, we might want to log this but not fail if using a tunnel/proxy that messes with headers
      console.error('Webhook signature verification failed')
      console.error('Computed:', digest)
      console.error('Received:', signature)
      console.error('URL used:', url)

      throw createError({
        statusCode: 401,
        statusMessage: 'Invalid signature'
      })
    }
  }

  if (!body) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing body'
    })
  }

  const payload = JSON.parse(body)

  if (payload.type === 'payment.updated') {
    const payment = payload.data.object.payment
    const sessionId = payment.description // We stored session ID in description

    if (sessionId) {
      const client = serverSupabaseServiceRole(event)

      // Update the session paid status
      const { error } = await (client.from('Session') as any)
        .update({ paid: true })
        .eq('id', sessionId)

      if (error) {
        console.error('Error updating session:', error)
        throw createError({
          statusCode: 500,
          statusMessage: 'Failed to update session'
        })
      }

      console.log(`Session ${sessionId} marked as paid.`)
    }
  }

  return { success: true }
})
