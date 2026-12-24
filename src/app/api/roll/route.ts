import { DiceRuleError } from "../../../dice/engine";
import { secureD10 } from "../../../dice/secure-d10";
import { applyRollRequest, BadRequestError } from "../../../roller/request";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected JSON" }, { status: 400 });
  }
  try {
    return Response.json({ roll: applyRollRequest(body, secureD10) });
  } catch (error) {
    if (error instanceof DiceRuleError || error instanceof BadRequestError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
