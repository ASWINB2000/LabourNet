/** A failure the user can act on; its message is shown as is. Everything else becomes a generic error. */
export class UserError extends Error {}

/** The caller is not allowed to touch this record (or it does not exist for them). */
export class ForbiddenError extends UserError {
  constructor(message = "You do not have access to this.") {
    super(message);
  }
}
