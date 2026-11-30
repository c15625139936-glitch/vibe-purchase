// auth.ts · 注册/登录 schema + 认证用户接口（prompt 第 3、4 条）
import { z } from "zod";

/** 注册请求 */
export const registerSchema = z.object({
  username: z.string().min(3).max(32),
  password: z.string().min(8).max(72),
  displayName: z.string().min(2).max(40).optional(),
  email: z.string().email().optional(),
});
export type IRegisterRequest = z.infer<typeof registerSchema>;

/** 登录请求 */
export const loginSchema = z.object({
  username: z.string().min(3).max(32),
  password: z.string().min(8).max(72),
});
export type ILoginRequest = z.infer<typeof loginSchema>;

/** 认证用户（对应 User 表字段裁剪） */
export interface IAuthUser {
  id: string;
  username: string;
  email?: string;
  displayName?: string;
  roles: string[];
}

/** 认证会话（后端签发的 token 对） */
export interface IAuthSession {
  accessToken: string;
  refreshToken: string;
  /** accessToken 剩余秒数 */
  expiresIn: number;
  user: IAuthUser;
}
