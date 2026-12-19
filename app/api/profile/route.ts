import { status, change } from "../../session";
export async function GET(req: Request) {
  return status(req);
}
export async function POST(req: Request) {
  return change(req);
}
