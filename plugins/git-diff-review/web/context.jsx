import { createContext, use, useSyncExternalStore } from "react";

const ReviewContext = createContext(null);

export function ReviewProvider({ review, children }) {
  return <ReviewContext value={review}>{children}</ReviewContext>;
}

export const useReview = () => use(ReviewContext);

// Select primitives or slices that stay referentially stable until they change.
export function useStore(select) {
  const review = use(ReviewContext);
  return useSyncExternalStore(review.subscribe, () => select(review.state));
}
