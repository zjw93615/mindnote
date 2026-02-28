export const getErrorMessage = (error: any): string => {
  if (error.response?.data?.detail) {
    const detail = error.response.data.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail)) {
      return detail.map((d: any) => d.msg).join(', ');
    }
  }
  return error.response?.data?.message || error.message || 'An unknown error occurred';
};
