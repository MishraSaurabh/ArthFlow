
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/recurring`;

function getHeaders() {
  const token = localStorage.getItem("arthflow_token");

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function handleResponse(response) {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

export async function getRecurring() {
  const response = await fetch(API_URL, {
    method: "GET",
    headers: getHeaders(),
  });

  return handleResponse(response);
}

export async function createRecurring(recurring) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(recurring),
  });

  return handleResponse(response);
}

export async function updateRecurring(id, recurring) {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(recurring),
  });

  return handleResponse(response);
}

export async function deleteRecurring(id) {
  const response = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return handleResponse(response);
}
