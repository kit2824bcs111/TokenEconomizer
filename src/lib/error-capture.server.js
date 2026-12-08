function errorDetails(error) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

function requestDetails(request) {
  return { method: request.method, path: new URL(request.url).pathname };
}

export const recordFunctionError = (error, serverFnMeta) =>
  console.error("Server function failed.", {
    function: serverFnMeta?.name ?? serverFnMeta?.id,
    ...errorDetails(error),
  });

export const recordRequestError = (request, error) =>
  console.error("Server request failed.", { ...requestDetails(request), ...errorDetails(error) });

export const recordRouteError = (request, error, route) =>
  console.error("Route render failed.", { ...requestDetails(request), route, ...errorDetails(error) });

export const recordErrorResponse = (request, result) => {
  const status = result?.response?.status;
  if (status >= 500) {
    console.error("Server returned an error response.", { ...requestDetails(request), status });
  }
};
