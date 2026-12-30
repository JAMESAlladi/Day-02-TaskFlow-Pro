export function getNetworkErrorMessage(error) {
  if (error?.name === "AbortError") {
    return "Request timed out. Please try again.";
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "No internet connection. Please check your network.";
  }

  if (error instanceof TypeError) {
    return "Unable to connect to the server. Please try again.";
  }

  return "Something went wrong. Please try again.";
}

export function getHttpErrorMessage(status) {
  switch (status) {
    case 400:
      return "Invalid request. Please check your input.";

    case 401:
      return "Your session has expired. Please sign in again.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "A conflict occurred. Please refresh and try again.";

    case 422:
      return "Please check the submitted information.";

    case 429:
      return "Too many requests. Please try again later.";

    case 500:
      return "An internal server error occurred.";

    case 502:
    case 503:
    case 504:
      return "The server is temporarily unavailable. Please try again later.";

    default:
      return "An unexpected error occurred. Please try again.";
  }
}
