import { Suspense, type ReactNode } from 'react';

/** Keeps the room of a chart loaded on demand, so that the page does not jump when it arrives. */
const ChartArea = ({ height, children }: { height: number; children: ReactNode }) => (
  <Suspense fallback={<div style={{ height }} />}>{children}</Suspense>
);

export default ChartArea;
