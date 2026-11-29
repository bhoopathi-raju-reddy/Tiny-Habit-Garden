declare global {
  namespace Express {
    interface Locals {
      userId?: string;
      sessionHash?: string;
    }
  }
}

export {};
