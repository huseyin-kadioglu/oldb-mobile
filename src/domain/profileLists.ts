import type { ProfileActivity, ProfileReview } from '@/src/domain/types';

export function isFinishedStatus(status?: string | null): boolean {
  return status === 'READ' || status === 'COMPLETED';
}

function timeValue(value?: string | null): number {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function reviewsByDate(reviews: ProfileReview[]): ProfileReview[] {
  return [...reviews].sort((a, b) => timeValue(b.readDate) - timeValue(a.readDate));
}

export function finishedActivities(items: ProfileActivity[]): ProfileActivity[] {
  return items
    .filter((item) => item.bookId != null && isFinishedStatus(item.status))
    .sort(
      (a, b) =>
        timeValue(b.readDate || b.updateDate) - timeValue(a.readDate || a.updateDate)
    );
}

export function otherActivities(items: ProfileActivity[]): ProfileActivity[] {
  return items
    .filter((item) => item.bookId != null && !isFinishedStatus(item.status))
    .sort((a, b) => timeValue(b.updateDate || b.readDate) - timeValue(a.updateDate || a.readDate));
}

/** Shelf actions, plus finished books when the reader left a comment. */
export function activityFeed(items: ProfileActivity[]): ProfileActivity[] {
  return items
    .filter(
      (item) =>
        item.bookId != null &&
        (!isFinishedStatus(item.status) || !!item.comment?.trim())
    )
    .sort((a, b) => timeValue(b.updateDate || b.readDate) - timeValue(a.updateDate || a.readDate));
}
