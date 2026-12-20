const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const shortMonthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short' });

export function formatDate(value) {
  return dateFormatter.format(new Date(value));
}

// Splits reports into the last months, oldest first and ending with the current month.
export function groupByMonth(reports, monthCount) {
  const today = new Date();
  return Array.from({ length: monthCount }, (_, index) => {
    const month = new Date(today.getFullYear(), today.getMonth() - (monthCount - 1 - index), 1);
    return {
      name: monthFormatter.format(month),
      shortName: shortMonthFormatter.format(month),
      reports: reports.filter(({ created_at: createdAt }) => {
        const date = new Date(createdAt);
        return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
      }),
    };
  });
}
