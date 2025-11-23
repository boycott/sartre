import { defineEventHandler, readBody, createError } from 'h3';
import { randomUUID } from "node:crypto";

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { amount, currency, description } = body

  const accessToken = process.env.SQUARE_ACCESS_TOKEN
  const locationId = process.env.SQUARE_LOCATION_ID
  const API = process.env.SQUARE_API_URL;

  if (!accessToken || !locationId || !API) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Server misconfiguration: Missing Square credentials'
    })
  }

  try {
    const response = await fetch(`${API}/online-checkout/payment-links`, {
      method: 'POST',
      headers: {
        'Square-Version': '2025-10-16',
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        idempotency_key: randomUUID(),
        description,
        quick_pay: {
          name: 'Therapy Session',
          price_money: {
            amount: Math.round(amount * 100),
            currency: currency || 'GBP'
          },
          location_id: locationId
        }
      })
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error('Square API Error:', errorData)
      throw createError({
        statusCode: response.status,
        statusMessage: 'Failed to create payment link',
        data: errorData
      })
    }

    const data = await response.json()
    return {
      url: data.payment_link.url,
      id: data.payment_link.id
    }
  } catch (error: any) {
    console.error('Payment Link Creation Error:', error)
    throw createError({
      statusCode: error.statusCode || 500,
      statusMessage: error.statusMessage || 'Internal Server Error'
    })
  }
})
