/**
 * Validate a password against the shared policy (min 8 chars, upper, lower,
 * number, special). Returns an error message, or `null` when valid. Takes a
 * `FormDataEntryValue | null` so it drops straight onto a form action's field.
 */
export function validatePassword(password: FormDataEntryValue | null): string | null {
  const minLength = 8;
  const value = password as string;
  const hasUppercase = /[A-Z]/.test(value);
  const hasLowercase = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(value);

  if (value.length < minLength) {
    return `Password must be at least ${minLength} characters long.`;
  }
  if (!hasUppercase) {
    return "Password must contain at least one uppercase letter.";
  }
  if (!hasLowercase) {
    return "Password must contain at least one lowercase letter.";
  }
  if (!hasNumber) {
    return "Password must contain at least one number.";
  }
  if (!hasSpecialChar) {
    return "Password must contain at least one special character.";
  }
  return null;
}
