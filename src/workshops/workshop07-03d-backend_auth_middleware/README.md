<div align="center">

  # Workshop 07.3.4: Backend Authorization Middleware

  ป้องกัน Express API ด้วย Session, Authentication และ Role  
  เพื่อให้ Backend เป็นผู้ตัดสินสิทธิ์จริง

  ![Level](https://img.shields.io/badge/Level-Intermediate-F59E0B)
  ![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
  ![Security](https://img.shields.io/badge/Security-Server_Side_Authorization-DC2626?logo=owasp&logoColor=white)

  [← Workshop 07.3.3](../workshop07-03c-redirect_from_state/README.md) · [หน้าหลัก](../../../README.md) · [Express Middleware Docs](https://expressjs.com/en/5x/guide/writing-middleware/)

  <br />
  <br />

  <img src="../../../assets-repo/images/workshop07-03d-backend-auth-middleware-hero.png" alt="HTTP Request ผ่าน Session, Authentication และ Role Middleware ก่อนเข้าสู่ Protected Admin API" width="900" />

</div>

---

## เกี่ยวกับ Workshop

ใน Workshop 07.3.1–07.3.3 เราใช้ React Router และ Zustand จัดการการเข้าถึงหน้าเว็บ:

- `ProtectedRoute` ตรวจว่าผู้ใช้ Login หรือยัง
- `AdminRoute` ตรวจว่าผู้ใช้มี Role ADMIN หรือไม่
- `LoginPage` นำผู้ใช้กลับ URL เดิมหลัง Login

Route Guards เหล่านี้ช่วยเรื่อง UX แต่ไม่สามารถป้องกันผู้ใช้เรียก Backend API โดยตรงได้

```text
Frontend Guard → ควบคุมการแสดงหน้าและ Navigation
Backend Middleware → บังคับ Authentication และ Authorization จริง
```

Workshop นี้จะสร้าง Express Middleware เพื่อให้ Backend ตรวจ Session และ Role ก่อนอนุญาตให้ Request เข้าถึง Protected Endpoint

## เป้าหมายการเรียนรู้

เมื่อจบ Workshop นี้ คุณจะสามารถ:

- อธิบาย Middleware Execution Flow ของ Express ได้
- ใช้ `RequestHandler`, `req`, `res` และ `next()` ได้
- สร้าง Authentication Middleware ที่ตอบ HTTP `401` ได้
- สร้าง Role Middleware Factory ที่ตอบ HTTP `403` ได้
- ประกอบ Middleware หลายตัวตามลำดับได้
- ป้องกัน API สำหรับ USER และ ADMIN แยกกันได้
- ทดสอบ Guest/USER/ADMIN ด้วย Status Matrix ได้
- เรียก Protected API จาก React และจัดการ Error ได้
- อธิบายว่าทำไม Backend ห้ามเชื่อ Role จาก Client ได้

## สารบัญ

1. [ทำไมต้องตรวจสิทธิ์ที่ Backend?](#1-ทำไมต้องตรวจสิทธิ์ที่-backend)
2. [Express Middleware ทำงานอย่างไร?](#2-express-middleware-ทำงานอย่างไร)
3. [เตรียม Backend และ Session Type](#3-เตรียม-backend-และ-session-type)
4. [สร้าง Authentication Middleware](#4-สร้าง-authentication-middleware)
5. [สร้าง Role Middleware Factory](#5-สร้าง-role-middleware-factory)
6. [นำ Middleware ไปป้องกัน API](#6-นำ-middleware-ไปป้องกัน-api)
7. [ทดสอบ HTTP 200, 401 และ 403](#7-ทดสอบ-http-200-401-และ-403)
8. [เชื่อม Protected API กับ React](#8-เชื่อม-protected-api-กับ-react)
9. [ข้อควรระวังก่อนใช้ Production](#9-ข้อควรระวังก่อนใช้-production)
10. [Workshop Challenge](#10-workshop-challenge)
11. [คำถามทบทวน](#11-คำถามทบทวน)
12. [สิ่งที่ต้องส่งก่อนขึ้น Workshop ถัดไป](#สิ่งที่ต้องส่งก่อนขึ้น-workshop-ถัดไป)

---

## 1. ทำไมต้องตรวจสิทธิ์ที่ Backend?

ผู้ใช้ควบคุมข้อมูลและโค้ดที่ทำงานใน Browser ได้ จึงสามารถ:

- แก้ Zustand State ผ่าน DevTools
- เรียก API โดยไม่ผ่าน React UI
- ส่ง Request ด้วย REST Client หรือ Script
- เปลี่ยน `user.role` ฝั่ง Frontend เป็น `"ADMIN"`

หาก Backend เชื่อ Frontend Guard หรือ Role ที่ Client ส่งมา ระบบจะถูกข้ามได้ง่าย

```mermaid
flowchart LR
  CLIENT["Browser / REST Client"] --> JSON["express.json()"]
  JSON --> SESSION["express-session<br/>โหลด Session จาก Cookie"]
  SESSION --> AUTH{"requiredAuth<br/>มี Session User?"}

  AUTH -- "No" --> R401["HTTP 401<br/>Unauthenticated"]
  AUTH -- "Yes" --> ROLE{"requireRole<br/>Role ถูกอนุญาต?"}

  ROLE -- "No" --> R403["HTTP 403<br/>Forbidden"]
  ROLE -- "Yes" --> HANDLER["Protected API Handler"]
  HANDLER --> R200["HTTP 200<br/>Protected Data"]

  classDef middleware fill:#172554,stroke:#60a5fa,color:#dbeafe
  classDef decision fill:#422006,stroke:#fbbf24,color:#fef3c7
  classDef denied fill:#450a0a,stroke:#fb7185,color:#ffe4e6
  classDef allowed fill:#052e2b,stroke:#2dd4bf,color:#ccfbf1

  class CLIENT,JSON,SESSION middleware
  class AUTH,ROLE decision
  class R401,R403 denied
  class HANDLER,R200 allowed
```

หลักสำคัญคือ Backend ต้องตรวจสิทธิ์จากข้อมูลที่เชื่อถือได้ทุก Request ไม่ใช่ตรวจเฉพาะตอนเปิดหน้า React

> [!IMPORTANT]
> Authentication ตอบคำถามว่า “ผู้ใช้คือใคร?” ส่วน Authorization ตอบว่า “ผู้ใช้นั้นทำสิ่งนี้ได้หรือไม่?” Login สำเร็จไม่ได้หมายความว่าจะเข้าถึงทุก Resource ได้

## 2. Express Middleware ทำงานอย่างไร?

Middleware คือฟังก์ชันที่ทำงานระหว่างการรับ HTTP Request และส่ง Response

ตัวอย่างที่ใช้อยู่แล้ว:

```ts
app.use(express.json());

app.use(
  session({
    // Session configuration
  }),
);
```

| Middleware | หน้าที่ |
| --- | --- |
| `express.json()` | แปลง JSON Request Body |
| `session()` | โหลด Session จาก Cookie/Session Store |
| `requiredAuth` | ตรวจว่ามี User ใน Session |
| `requireRole` | ตรวจว่า User มี Role ที่อนุญาต |

### req, res และ next

```ts
import type {
  NextFunction,
  Request,
  Response,
} from "express";

function myMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  console.log("Middleware executed");
  next();
}
```

| Parameter | หน้าที่ |
| --- | --- |
| `req` | ข้อมูล Request เช่น URL, Headers, Body และ Session |
| `res` | สร้าง Response ที่ส่งกลับ Client |
| `next()` | ส่งการควบคุมไปยัง Middleware/Handler ถัดไป |

Middleware ต้องทำอย่างใดอย่างหนึ่ง:

```text
1. จบ Request ด้วย Response
หรือ
2. เรียก next() เพื่อไปขั้นถัดไป
```

> [!WARNING]
> หาก Middleware ไม่ส่ง Response และไม่เรียก `next()`, Request จะค้างโดยไม่มีผลลัพธ์

### ทำไมลำดับ Middleware สำคัญ?

Express เรียก Middleware ตามลำดับที่ประกาศ ดังนั้น `express-session` ต้องทำงานก่อน `requiredAuth` เพื่อให้ `req.session.user` พร้อมใช้งาน

## 3. เตรียม Backend และ Session Type

โครงสร้าง Backend ของ Workshop:

```text
server/
├── src/
│   ├── middlewares/
│   │   └── auth.middleware.ts
│   ├── types/
│   │   └── auth.ts
│   └── server.ts
├── package.json
└── tsconfig.json
```

### Module Augmentation ของ express-session

ใน `server/src/server.ts` มี Declaration นี้:

```ts
declare module "express-session" {
  interface SessionData {
    user?: AuthUser;
  }
}
```

TypeScript จึงรู้จัก `req.session.user` ใน Middleware และ Route Handlers ที่ Compile อยู่ใน Project เดียวกัน

เมื่อโปรเจกต์ใหญ่ขึ้นสามารถย้าย Declaration ไปไว้ในไฟล์ `.d.ts` แยกต่างหากได้

### Session Middleware ต้องมาก่อน Routes

```ts
app.use(express.json());

app.use(
  session({
    name: "workshop.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      maxAge: 30 * 60 * 1000,
    },
  }),
);

// Protected Routes ประกาศหลัง Session Middleware
```

> [!NOTE]
> `secure: false` ใช้สำหรับ Local HTTP Workshop เท่านั้น Production ที่ให้บริการผ่าน HTTPS ควรกำหนด Cookie และ Proxy Settings ให้เหมาะกับ Deployment จริง

## 4. สร้าง Authentication Middleware

เปิด `server/src/middlewares/auth.middleware.ts`

```ts
import type { RequestHandler } from "express";

export const requiredAuth: RequestHandler = (req, res, next) => {
  const user = req.session.user;

  if (!user) {
    res.status(401).json({
      message: "Unauthenticated",
    });
    return;
  }

  next();
};
```

### ทำไมใช้ RequestHandler?

```ts
const requiredAuth: RequestHandler = (req, res, next) => {
  // ...
};
```

`RequestHandler` ตรวจว่าฟังก์ชันมีรูปแบบที่ Express ใช้เป็น Middleware ได้ จึงไม่ต้องประกาศ Type ของ `req`, `res` และ `next` ซ้ำ

> [!NOTE]
> Middleware นี้ไม่มี `await` จึงไม่จำเป็นต้องประกาศ `async` หากเพิ่มงาน Async ภายหลัง Express 5 จะส่ง Promise rejection หรือ Error ที่ Throw ไปยัง Error Handling Flow

### ทำไมตรวจ req.session.user?

Login Route เคยบันทึก User ฝั่ง Backend:

```ts
req.session.user = account.user;
```

เมื่อ Browser ส่ง Session Cookie กลับมา `express-session` จะโหลด Session และทำให้ Middleware อ่าน `req.session.user` ได้

Middleware จึงไม่ได้เชื่อ User Object จาก Zustand หรือ Request Body

### ทำไมต้อง return หลังตอบ 401?

```ts
if (!user) {
  res.status(401).json({ message: "Unauthenticated" });
  return;
}
```

เมื่อส่ง Response แล้วต้องหยุด Flow นี้ หากปล่อยให้เรียก `next()` ต่อ Request ที่ไม่มี Authentication อาจเข้าสู่ Handler หรือเกิดการส่ง Response ซ้ำ

### ใช้กับ Protected Endpoint

```ts
app.get("/api/employees", requiredAuth, (req, res) => {
  return res.status(200).json({ employees });
});
```

```text
GET /api/employees → requiredAuth → Route Handler
```

Guest หยุดที่ HTTP `401`; USER และ ADMIN ผ่านไป Handler

## 5. สร้าง Role Middleware Factory

Authentication อย่างเดียวไม่พอสำหรับ Admin API เราต้องตรวจ Authorization เพิ่ม

```ts
import type { RequestHandler } from "express";
import type { AuthUser } from "../types/auth.js";

type Role = AuthUser["role"];

export const requireRole = (
  allowedRoles: readonly Role[],
): RequestHandler => {
  return (req, res, next) => {
    const { user } = req.session;

    if (!user) {
      res.status(401).json({
        message: "Unauthenticated",
      });
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        message: "Forbidden",
      });
      return;
    }

    next();
  };
};
```

### Middleware Factory คืออะไร?

`requiredAuth` เป็น Middleware ที่ใช้ได้ทันที:

```ts
app.get("/api/employees", requiredAuth, handler);
```

`requireRole` เป็นฟังก์ชันที่รับ Configuration แล้วคืน Middleware:

```ts
app.get(
  "/api/admin/summary",
  requireRole(["ADMIN"]),
  handler,
);
```

รูปแบบ Factory ทำให้ Middleware ตัวเดียวรองรับ Role หลายชุด

### ทำไมใช้ AuthUser["role"]?

```ts
type Role = AuthUser["role"];
```

TypeScript ดึง Type จาก Property เดิม:

```ts
type Role = "USER" | "ADMIN";
```

จึงไม่ต้องประกาศ Union ซ้ำ และ Type จะเปลี่ยนตาม `AuthUser`

### readonly Role[]

```ts
allowedRoles: readonly Role[]
```

Middleware อ่านหรือใช้ `.includes()` ได้ แต่แก้ไข Array ผ่าน Parameter ไม่ได้

```ts
allowedRoles.includes("ADMIN"); // ✅
allowedRoles.push("USER");      // ❌ TypeScript Error
```

### ทำไม requireRole ตรวจ user ซ้ำ?

แม้ Route ปกติจะวาง `requiredAuth` ก่อน `requireRole`, การตรวจซ้ำทำให้ Role Middleware ปลอดภัยเมื่อนำไปใช้ลำพัง และ TypeScript ไม่ได้อนุมานข้าม Middleware ว่า `user` มีค่าแล้ว

## 6. นำ Middleware ไปป้องกัน API

เพิ่ม Import ใน `server/src/server.ts`:

```ts
import {
  requiredAuth,
  requireRole,
} from "./middlewares/auth.middleware.js";
```

### API สำหรับผู้ใช้ที่ Login แล้ว

```ts
app.get("/api/employees", requiredAuth, (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  return res.status(200).json({
    employees,
  });
});
```

ทั้ง USER และ ADMIN เรียก Endpoint นี้ได้ เพราะตรวจเฉพาะ Authentication

### API สำหรับ ADMIN

```ts
app.get(
  "/api/admin/summary",
  requiredAuth,
  requireRole(["ADMIN"]),
  (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).json({
      totalEmployees: employees.length,
      reportName: "Admin Summary (Demo)",
    });
  },
);
```

Express เรียกตามลำดับ:

```text
Session Middleware
      ↓
requiredAuth
      ↓
requireRole(["ADMIN"])
      ↓
Admin Summary Handler
```

### API สำหรับหลาย Role

```ts
app.get(
  "/api/reports",
  requiredAuth,
  requireRole(["ADMIN", "USER"]),
  (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      reportName: "Workshop07.03.04 report",
    });
  },
);
```

Guest ถูกปฏิเสธ แต่ USER และ ADMIN ผ่านได้

### ทำไมไม่อ่าน Role จาก Request Body?

```json
{
  "role": "ADMIN"
}
```

Client สามารถปลอมข้อมูลนี้ได้ Middleware จึงอ่าน Role จาก Backend Session:

```ts
req.session.user?.role
```

> [!IMPORTANT]
> สำหรับ Production อาจเก็บเพียง User ID ใน Session แล้วอ่าน Role/สถานะบัญชีล่าสุดจากฐานข้อมูลหรือ Authorization Service เพื่อไม่ใช้สิทธิ์เก่าตลอดอายุ Session

## 7. ทดสอบ HTTP 200, 401 และ 403

### Status Matrix

| ผู้เรียก | `/api/employees` | `/api/admin/summary` | `/api/reports` |
| --- | :---: | :---: | :---: |
| Guest | `401` | `401` | `401` |
| USER | `200` | `403` | `200` |
| ADMIN | `200` | `200` | `200` |

```mermaid
flowchart TD
  REQUEST["GET /api/admin/summary"] --> SESSION{"มี Session User?"}
  SESSION -- "No" --> UNAUTH["401 Unauthenticated"]
  SESSION -- "Yes" --> ROLE{"Role = ADMIN?"}
  ROLE -- "No: USER" --> FORBIDDEN["403 Forbidden"]
  ROLE -- "Yes: ADMIN" --> SUCCESS["200 Admin Summary"]

  classDef request fill:#172554,stroke:#60a5fa,color:#dbeafe
  classDef decision fill:#422006,stroke:#fbbf24,color:#fef3c7
  classDef denied fill:#450a0a,stroke:#fb7185,color:#ffe4e6
  classDef allowed fill:#052e2b,stroke:#2dd4bf,color:#ccfbf1

  class REQUEST request
  class SESSION,ROLE decision
  class UNAUTH,FORBIDDEN denied
  class SUCCESS allowed
```

### ความหมายของ Status

| Status | ความหมายใน Workshop |
| --- | --- |
| `200 OK` | ผ่าน Authentication และ Authorization |
| `401 Unauthorized` | ไม่มี Authentication Credentials ที่ถูกต้อง |
| `403 Forbidden` | ยืนยันตัวตนแล้วแต่ไม่มี Permission |

### Sequence ของ Admin API

```mermaid
sequenceDiagram
  actor Client
  participant Express
  participant Session as express-session
  participant Auth as requiredAuth
  participant Role as requireRole ADMIN
  participant Handler as Admin Handler

  Client->>Express: GET /api/admin/summary + Cookie
  Express->>Session: โหลด Session
  Session-->>Auth: req.session.user
  Auth->>Role: next() เมื่อมี User
  Role->>Role: ตรวจ user.role

  alt Role = ADMIN
    Role->>Handler: next()
    Handler-->>Client: 200 Admin Summary
  else Role = USER
    Role-->>Client: 403 Forbidden
  else ไม่มี Session
    Auth-->>Client: 401 Unauthenticated
  end
```

> [!NOTE]
> README อธิบายผลที่คาดหวังจาก Logic ปัจจุบัน การยืนยัน Runtime ควรทดสอบ Server และ HTTP Requests จริงด้วย

## 8. เชื่อม Protected API กับ React

### สร้าง Admin Service

ไฟล์ `src/services/adminService.ts`:

```ts
export interface AdminSummary {
  totalEmployees: number;
  reportName: string;
}

export async function getAdminSummaryApi(): Promise<AdminSummary> {
  const response = await fetch("/api/admin/summary", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (response.status === 401) {
    throw new Error("Authentication required");
  }

  if (response.status === 403) {
    throw new Error("Permission denied");
  }

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as AdminSummary;
}
```

จุดสำคัญ:

- URL เริ่มด้วย `/` จึงอ้างอิงจาก Root ของ Origin
- `credentials: "include"` อนุญาตให้ Browser ส่ง Cookie ตาม Policy
- แยก HTTP `401`, `403` และ Error อื่นเพื่อแสดงข้อความเหมาะสม
- Type Assertion ช่วย TypeScript แต่ไม่ใช่ Runtime Validation

### เรียก API จาก AdminPage

```tsx
useEffect(() => {
  let ignore = false;

  void getAdminSummaryApi()
    .then((data) => {
      if (!ignore) setSummary(data);
    })
    .catch((error: unknown) => {
      if (!ignore) {
        setError(
          error instanceof Error
            ? error.message
            : "Unable to load admin summary",
        );
      }
    });

  return () => {
    ignore = true;
  };
}, []);
```

`ignore` ป้องกัน Effect เก่ามาอัปเดต Component State หลัง Cleanup แต่ไม่ได้ยกเลิก HTTP Request ที่ส่งไปแล้ว หากต้องการยกเลิก Request ให้พิจารณา `AbortController`

```text
AdminPage Render
      ↓
getAdminSummaryApi()
      ↓
Backend Session + Role Middleware
      ↓
200 → แสดง Summary
401 → Authentication required
403 → Permission denied
```

> [!IMPORTANT]
> แม้ `AdminPage` จะผ่าน `AdminRoute`, Backend API ยังต้องตรวจสิทธิ์อีกครั้งและเป็นผู้ตัดสินสุดท้าย

## 9. ข้อควรระวังก่อนใช้ Production

Workshop นี้เน้น Middleware Flow ด้วย Demo Accounts และ Development Session Configuration ระบบจริงยังต้องพิจารณา:

### 9.1 Session Store

Default Memory Store ของ `express-session` เหมาะสำหรับ Development ไม่ควรใช้เป็น Production Session Store

### 9.2 Password Storage

ห้ามเก็บ Password แบบ Plain Text ควรใช้ Password Hashing ที่เหมาะสมและระบบจัดการบัญชีจริง

### 9.3 Cookie และ CSRF

กำหนด `Secure`, `HttpOnly`, `SameSite`, Domain/Path และ CSRF Protection ให้เหมาะกับสถาปัตยกรรมและ Deployment

### 9.4 Deny by Default

Endpoint ใหม่ควรถูกปฏิเสธโดย Default จนกว่าจะกำหนดสิทธิ์ชัดเจน และควรตรวจ Permission ทุก Request

### 9.5 Resource-level Authorization

Role อย่างเดียวอาจไม่พอ ตัวอย่างเช่น USER อาจอ่านได้เฉพาะ Employee ในแผนกของตน ต้องตรวจ Ownership, Tenant หรือ Resource Attribute เพิ่ม

### 9.6 Role อาจเปลี่ยนระหว่าง Session

หากเก็บ Role ไว้ใน Session นานเกินไป สิทธิ์อาจเก่ากว่าฐานข้อมูล ควรกำหนด Strategy สำหรับ Refresh หรือ Revalidation ตามความเสี่ยงของระบบ

### 9.7 ทดสอบ Authorization

ควรมี Automated Tests สำหรับ Guest, USER, ADMIN, Missing Session, Expired Session และ Resource ที่ผู้ใช้ไม่มีสิทธิ์

## 10. Workshop Challenge

ฝึกออกแบบ Middleware ที่นำกลับมาใช้ซ้ำได้และทดสอบ Request Flow

### ภารกิจหลัก

**ความคืบหน้า: 9/9**

- [x] สร้าง `server/src/middlewares/auth.middleware.ts`
- [x] สร้าง `requiredAuth` ด้วย `RequestHandler`
- [x] สร้าง `requireRole` ด้วย Middleware Factory
- [x] เพิ่ม `GET /api/employees` ที่ใช้ Authentication Middleware
- [x] เพิ่ม `GET /api/admin/summary` ที่ใช้ Authentication + Role
- [x] รองรับ Guest → HTTP `401`
- [x] รองรับ USER → HTTP `403` บน Admin API
- [x] รองรับ ADMIN → HTTP `200` บน Admin API
- [x] สร้าง `adminService.ts` และเรียกจาก React

### Challenge A — หลาย Role

สร้าง Endpoint:

```text
GET /api/reports
```

USER และ ADMIN เข้าได้ แต่ Guest เข้าไม่ได้

<details>
<summary><strong>เปิดคำใบ้</strong></summary>

```ts
requiredAuth,
requireRole(["ADMIN", "USER"]),
```

โค้ดปัจจุบันทำ Challenge นี้แล้วใน `server.ts`

</details>

### Challenge B — ทดลองถอด Role Middleware

สำหรับ Local Experiment เท่านั้น ให้ถอด `requireRole(["ADMIN"])` จาก `/api/admin/summary` ชั่วคราว แล้วเรียกด้วยบัญชี USER

<details>
<summary><strong>ผลที่ควรสังเกต</strong></summary>

USER จะผ่าน `requiredAuth` และได้รับ HTTP `200` เพราะไม่มี Middleware ตรวจ Role แล้ว นี่แสดงว่าการขาด Authorization Check เพียงจุดเดียวทำให้ Protected Resource ถูกเปิดเผยได้

ใส่ Role Middleware กลับทันทีหลังทดลอง

</details>

### Challenge C — ใช้ Middleware กับ /auth/me

พิจารณานำ `requiredAuth` มาใช้กับ `/api/auth/me` เพื่อลด Logic ตรวจ Session ซ้ำ

<details>
<summary><strong>จุดที่ต้องคิด</strong></summary>

- Behavior เมื่อไม่มี Session ต้องยังตรงกับ Frontend
- หากตั้ง `Cache-Control: no-store` ใน Handler หลัง `requiredAuth`, Response `401` จาก Middleware จะไม่ได้ Header นี้
- อาจสร้าง Middleware สำหรับ Security Headers แยกและวางก่อน Authentication Middleware

</details>

## 11. คำถามทบทวน

### 1. requiredAuth กับ requireRole ต่างกันอย่างไร?

- A. ตัวแรกตรวจตัวตน ส่วนตัวหลังตรวจ Permission ตาม Role
- B. ทั้งสองทำหน้าที่เหมือนกันทุกอย่าง
- C. ตัวแรกใช้กับ React ส่วนตัวหลังใช้กับ Express

<details>
<summary><strong>ดูคำตอบ</strong></summary>

**คำตอบ: A** — Authentication ยืนยันว่ามี User ใน Session ส่วน Authorization ตรวจว่า User นั้นมี Role ที่ Endpoint อนุญาต

</details>

### 2. ถ้า Middleware ไม่ตอบ Response และไม่เรียก next() จะเกิดอะไรขึ้น?

- A. Express ข้ามไป Handler อัตโนมัติ
- B. Request ค้างเพราะไม่มีส่วนใดทำงานต่อหรือจบ Response
- C. Express เปลี่ยนเป็น HTTP `200`

<details>
<summary><strong>ดูคำตอบ</strong></summary>

**คำตอบ: B** — Middleware ต้องจบ Request-response cycle หรือส่งการควบคุมต่อด้วย `next()`

</details>

### 3. ทำไมการแก้ Role ใน Zustand จึงไม่ควรทำให้ USER เรียก Admin API ได้?

- A. เพราะ Backend อ่าน Identity/Role จาก Server-side Session ไม่ใช่ Zustand
- B. เพราะ React ป้องกัน DevTools ได้
- C. เพราะ Browser แก้ JavaScript Object ไม่ได้

<details>
<summary><strong>ดูคำตอบ</strong></summary>

**คำตอบ: A** — Client State ถูกแก้ไขได้ Backend จึงต้องใช้ข้อมูลจาก Session/Database ที่เชื่อถือได้และตรวจทุก Request

</details>

## สิ่งที่ต้องส่งก่อนขึ้น Workshop ถัดไป

1. `server/src/middlewares/auth.middleware.ts`
2. `server/src/server.ts` พร้อม Protected Endpoints
3. `src/services/adminService.ts`
4. `src/pages/AdminPage.tsx`
5. ผลการทดสอบ Guest, USER และ ADMIN
6. คำตอบของคำถามทบทวนทั้งสามข้อ

สิ่งที่จะตรวจ:

- รูปแบบ `RequestHandler` และ Middleware Factory
- การจบ Response เทียบกับการเรียก `next()`
- ลำดับ Session → Authentication → Authorization → Handler
- HTTP Status `200`, `401` และ `403`
- แหล่งที่มาของ Identity และ Role
- Error Handling ฝั่ง React
- ขอบเขต Frontend Guard กับ Backend Enforcement

## เตรียมพร้อมสำหรับ Workshop ถัดไป

หัวข้อถัดไปคือ **Authentication Reliability** ซึ่งจะจัดการกรณีที่เกิดขึ้นในระบบจริง:

- Session หมดอายุระหว่างเปิดหน้า Admin
- API ตอบ HTTP `401` แต่ Zustand ยังคิดว่า Login อยู่
- `checkAuth()` ตอบกลับหลัง Logout และเขียน State ผิดลำดับ
- Request ซ้ำและ Race Conditions
- การยกเลิก Request ด้วย `AbortController`

## แหล่งข้อมูลเพิ่มเติม

- [Express 5: Writing Middleware](https://expressjs.com/en/5x/guide/writing-middleware/)
- [Express 5: Using Middleware](https://expressjs.com/en/guide/using-middleware.html)
- [Express Session](https://expressjs.com/en/resources/middleware/session.html)
- [MDN: HTTP 401 Unauthorized](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/401)
- [MDN: HTTP 403 Forbidden](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/403)
- [OWASP: Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

### ไฟล์ภาพและ Diagram

- [ภาพ Backend Authorization Middleware](../../../assets-repo/images/workshop07-03d-backend-auth-middleware-hero.png)
- [Flowchart: Middleware Pipeline](../../../assets-repo/diagrams/workshop07-03d-middleware-pipeline.mmd)
- [Flowchart: HTTP Status Decision](../../../assets-repo/diagrams/workshop07-03d-status-decision.mmd)
- [Sequence Diagram: Admin API Authorization](../../../assets-repo/diagrams/workshop07-03d-admin-api-sequence.mmd)

Mermaid แสดงเป็นแผนภาพบน GitHub และ Markdown Viewer ที่รองรับ ส่วนไฟล์ `.mmd` เก็บต้นฉบับสำหรับแก้ไขหรือ Export ต่อไว้ใน `assets-repo`

---

<div align="center">

  **ถัดไป:** Workshop 07.4 — Authentication Reliability

  [← Workshop 07.3.3](../workshop07-03c-redirect_from_state/README.md) · [กลับสู่หน้าหลัก](../../../README.md)

</div>
