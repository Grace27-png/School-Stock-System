const API_BASE_URL = import.meta.env.VITE_API_URL
  || `${window.location.protocol}//${window.location.hostname}:8000`

export async function fetchDashboard(signal) {
  const response = await fetch(`${API_BASE_URL}/api/dashboard/`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    const error = new Error(`Could not load dashboard data (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

function getCookie(name) {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${name}=`))

  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : ''
}

export async function createItem(item) {
  const response = await fetch(`${API_BASE_URL}/api/items/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
    body: JSON.stringify(item),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not save item (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export async function createDepartment(department) {
  const response = await fetch(`${API_BASE_URL}/api/departments/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
    body: JSON.stringify(department),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not save department (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export async function createOrderRequest(order) {
  const response = await fetch(`${API_BASE_URL}/api/order-requests/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
    body: JSON.stringify(order),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not submit order request (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export async function createStockMovement(movement) {
  const response = await fetch(`${API_BASE_URL}/api/stock-movements/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
    body: JSON.stringify(movement),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not record stock movement (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export async function fetchStockMovements() {
  const response = await fetch(`${API_BASE_URL}/api/stock-movements/`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not load stock activity (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  const data = await response.json()
  return Array.isArray(data) ? data : data.results
}

export async function fetchReports() {
  const response = await fetch(`${API_BASE_URL}/api/reports/`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not load saved reports (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export async function createReport(report) {
  const response = await fetch(`${API_BASE_URL}/api/reports/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
    body: JSON.stringify(report),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const details = Object.entries(body)
      .map(([field, messages]) => `${field}: ${[].concat(messages).join(', ')}`)
      .join(' ')
    const error = new Error(details || `Could not generate report (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export async function deleteItem(itemId) {
  const response = await fetch(`${API_BASE_URL}/api/items/?id=${itemId}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(body.detail || `Could not delete item (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }
}

export async function reviewOrderRequest(orderId, action) {
  const response = await fetch(`${API_BASE_URL}/api/order-requests/${orderId}/review/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRFToken': getCookie('csrftoken'),
    },
    body: JSON.stringify({ action }),
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(body.detail || `Could not update order request (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return response.json()
}

export const djangoLoginUrl = `${API_BASE_URL}/login/`
