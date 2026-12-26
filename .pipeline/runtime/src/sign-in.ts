// Only these messages may be shown by login. Child output and filesystem
// exceptions can contain credentials.
export class LoginError extends Error {}
export class LoginCancelled extends LoginError {
  constructor() { super('sign-in cancelled') }
}

export class SignInRequired extends Error {
  agent:string
  version:string
  constructor(agent:string,version:string,message:string) {
    super(message)
    this.agent=agent
    this.version=version
  }
}
