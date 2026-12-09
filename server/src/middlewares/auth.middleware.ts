import type { RequestHandler } from "express";
import type { AuthUser } from "../types/auth.js";

export const requiredAuth: RequestHandler = async (req, res, next) => {
  const user = req.session.user;

  if (!user) {
    res.status(401).json({
      message: "Unauthenticated",
    });
    return;
  }

  next();
};

type Role = AuthUser["role"];

export const requireRole = (allowedRoles: readonly Role[]): RequestHandler => {
  return (req, res, next) => {
    const { user } = req.session;

    if (!user) {
      res.status(401).json({
        message: "Unauthenticated",
      });
      return;
    }

    if(!allowedRoles.includes(user.role)) {
      res.status(403).json({
        message: "Forbidden"
      });

      return;
    }

    next();
  };
};
