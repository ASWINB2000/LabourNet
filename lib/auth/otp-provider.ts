import "server-only";

export interface OtpProvider {
  /** Deliver `code` to `phone` (E.164). Throws when delivery fails. */
  send(phone: string, code: string): Promise<void>;
}

/** Development provider: prints the code to the server console. The only place a code is ever logged. */
export class DevOtpProvider implements OtpProvider {
  async send(phone: string, code: string): Promise<void> {
    console.log(`[dev-otp] code for ${phone}: ${code}`);
  }
}

/** MSG91 SMS provider. Stub until the sender ID and DLT template are approved (docs/MVP_PLAN.md week-1 checklist). */
export class Msg91OtpProvider implements OtpProvider {
  constructor(
    private readonly authKey = process.env.MSG91_AUTH_KEY,
    private readonly templateId = process.env.MSG91_TEMPLATE_ID,
  ) {}

  async send(): Promise<void> {
    if (!this.authKey || !this.templateId) throw new Error("MSG91 is not configured (set MSG91_AUTH_KEY and MSG91_TEMPLATE_ID)");
    throw new Error("MSG91 delivery is not implemented yet");
  }
}

export function getOtpProvider(): OtpProvider {
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID && process.env.NODE_ENV === "production") {
    return new Msg91OtpProvider();
  }
  return new DevOtpProvider();
}
