export async function notifyOwner(input: {
  title: string;
  content: string;
}): Promise<boolean> {
  console.warn("[Notification] No notification provider configured:", input.title);
  return false;
}
