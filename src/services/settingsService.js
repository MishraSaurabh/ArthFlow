
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/settings`;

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

export async function getSettings() {
  const response = await fetch(API_URL, {
    method: "GET",
    headers: getHeaders(),
  });

  return handleResponse(response);
}

export async function updateSettings(settings) {
  const response = await fetch(API_URL, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(settings),
  });

  return handleResponse(response);
}
