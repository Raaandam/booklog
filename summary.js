function includesPage(range, page) {
  return range.start <= page && page <= range.end;
}

function findPageRange(book, page) {
  return book.pageRanges?.find((range) => includesPage(range, page));
}

function savedPageRangesFor(book, page) {
  return (book.savedPageRanges ?? []).filter((range) => includesPage(range, page)).reverse();
}

function validatePageRange(book, start, end, pageCount) {
  const isValidPage = (page) => Number.isSafeInteger(page) && page >= 1 && page <= pageCount;
  if (!isValidPage(start) || !isValidPage(end)) {
    return "Enter two page numbers from 1 to " + pageCount + ".";
  }
  if (start >= end) return "The end page must come after the start page.";

  if (book.pageRanges?.some((range) => start <= range.end && range.start <= end)) {
    return "Some of these pages already share a summary. Choose a range outside those pages.";
  }
  return "";
}

function withSummaryText(record, summary, now) {
  if (record.summary === summary) return record;

  const hadText = Boolean(record.summary.trim());
  const hasText = Boolean(summary.trim());
  const updated = { ...record, summary };
  if (!hadText && !hasText) return updated;

  if (!hadText && record.summaryAddedAt == null && record.summaryEditedAt == null) {
    updated.summaryAddedAt = now;
  } else {
    updated.summaryEditedAt = now;
  }
  return updated;
}

function makePageRange(book, start, end, now) {
  const entries = Object.entries(book.sections.page)
    .map(([page, section]) => [Number(page), section.summary])
    .filter(([page, summary]) => start <= page && page <= end && summary?.trim())
    .sort(([first], [second]) => first - second);
  const summary = entries.length === 1
    ? entries[0][1]
    : entries.map(([page, text]) => "Page " + page + "\n" + text).join("\n\n");
  return withSummaryText({ start, end, summary: "" }, summary, now);
}

module.exports = {
  findPageRange,
  makePageRange,
  savedPageRangesFor,
  validatePageRange,
  withSummaryText,
};
