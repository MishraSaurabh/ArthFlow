
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/transactions`;

// Login user ka token lena
function getHeaders() {
  const token = localStorage.getItem("arthflow_token");

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

// API response ko handle karna
async function handleResponse(response) {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

// 1. Saare transactions fetch karna
export async function getTransactions() {
  const response = await fetch(API_URL, {
    method: "GET",
    headers: getHeaders(),
  });

  return handleResponse(response);
}

// 2. Naya transaction add karna
export async function createTransaction(transaction) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(transaction),
  });

  return handleResponse(response);
}

// 3. Transaction update karna
export async function updateTransaction(id, transaction) {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(transaction),
  });

  return handleResponse(response);
}

// 4. Transaction delete karna
export async function deleteTransaction(id) {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return handleResponse(response);
}
