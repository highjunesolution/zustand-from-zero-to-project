<div align="center">

  # Workshop 07.3.3: Redirect After Login

  จดจำ URL ที่ผู้ใช้ต้องการเข้าก่อน Login  
  แล้วนำทางกลับด้วย React Router State และ Zustand

  ![Level](https://img.shields.io/badge/Level-Intermediate-F59E0B)
  ![React Router](https://img.shields.io/badge/React_Router-Location_State-CA4245?logo=reactrouter&logoColor=white)
  ![Security](https://img.shields.io/badge/Security-Safe_Redirect-DC2626?logo=owasp&logoColor=white)

  [← Workshop 07.3.2](../workshop07-03b-role_based_route/README.md) · [หน้าหลัก](../../../README.md) · [React Router Docs](https://reactrouter.com/api/hooks/useNavigate)

  <br />
  <br />

  <img src="../../../assets-repo/images/workshop07-03c-redirect-after-login-hero.png" alt="Redirect ผู้ใช้ผ่านหน้า Login แล้วกลับไปยัง Protected Route เดิม พร้อม Role Guard สำหรับหน้า Admin" width="900" />

</div>

---

## เกี่ยวกับ Workshop

ใน Workshop 07.3.2 เราสร้าง `ProtectedRoute`, `AdminRoute` และระบบแยกสิทธิ์ USER/ADMIN แล้ว แต่ยังมีปัญหาที่พบได้บ่อยในระบบจริง:

```text
ผู้ใช้เปิด /employees → ยังไม่ได้ Login → ถูกส่งไป /login
                                            │
                                            └── Login สำเร็จ → /dashboard
```

ระบบส่งผู้ใช้ไป `/dashboard` ทุกครั้ง แม้ปลายทางเดิมที่ต้องการคือ `/employees`

Workshop นี้จะแก้ Flow ให้หน้า Protected Route ส่ง URL เดิมไปกับ Router State แล้ว `LoginPage` อ่านค่านั้นและนำผู้ใช้กลับหลัง Login สำเร็จ

```text
ผู้ใช้เปิด /employees → /login → Login สำเร็จ → /employees
```

## เป้าหมายการเรียนรู้

เมื่อจบ Workshop นี้ คุณจะสามารถ:

- อธิบาย Redirect flow ก่อนและหลังปรับปรุงได้
- อ่าน URL ปัจจุบันด้วย `useLocation()` ได้
- ส่งข้อมูลไปกับ `<Navigate state={...}>` ได้
- รักษา Pathname, Query String และ Hash ได้
- ตรวจสอบ `location.state` ที่มี Type เป็น `unknown` ได้
- นำทางหลัง Login ด้วย `useNavigate()` ได้
- อธิบายผลของ `replace` ต่อ Browser History ได้
- แยก Redirect UX ออกจาก Authentication/Authorization ได้

## สารบัญ

1. [ทำความเข้าใจ Redirect Flow](#1-ทำความเข้าใจ-redirect-flow)
2. [รู้จัก useLocation](#2-รู้จัก-uselocation)
3. [ส่ง URL เดิมจาก ProtectedRoute](#3-ส่ง-url-เดิมจาก-protectedroute)
4. [ตรวจสอบ Router State อย่างปลอดภัย](#4-ตรวจสอบ-router-state-อย่างปลอดภัย)
5. [Navigate หลัง Login สำเร็จ](#5-navigate-หลัง-login-สำเร็จ)
6. [แยกหน้าที่ของ Route, Page และ Form](#6-แยกหน้าที่ของ-route-page-และ-form)
7. [ทดสอบ Redirect, Role และ History](#7-ทดสอบ-redirect-role-และ-history)
8. [ขอบเขตด้าน Security](#8-ขอบเขตด้าน-security)
9. [Workshop Challenge](#9-workshop-challenge)
10. [คำถามทบทวน](#10-คำถามทบทวน)
11. [สิ่งที่ต้องส่งก่อนขึ้น Workshop 07.3.4](#สิ่งที่ต้องส่งก่อนขึ้น-workshop-0734)

---

## 1. ทำความเข้าใจ Redirect Flow

### เปรียบเทียบ Flow เดิมกับ Flow ใหม่

```mermaid
flowchart LR
  REQUEST["Guest เปิด /employees"]

  REQUEST --> OLD_LOGIN["Flow เดิม: /login"]
  OLD_LOGIN --> OLD_TARGET["/dashboard"]

  REQUEST --> NEW_LOGIN["Flow ใหม่: /login<br/>state.from = /employees"]
  NEW_LOGIN --> SUCCESS["Login สำเร็จ"]
  SUCCESS --> NEW_TARGET["/employees"]

  classDef start fill:#0f2942,stroke:#38bdf8,color:#e0f2fe
  classDef old fill:#3f1d2e,stroke:#fb7185,color:#ffe4e6
  classDef fresh fill:#12352f,stroke:#2dd4bf,color:#ccfbf1

  class REQUEST start
  class OLD_LOGIN,OLD_TARGET old
  class NEW_LOGIN,SUCCESS,NEW_TARGET fresh
```

Flow เดิมทำให้ผู้ใช้ต้องกลับไปเปิดหน้า Employees ด้วยตัวเอง ส่วน Flow ใหม่จดจำปลายทางและนำกลับให้อัตโนมัติ

เราต้องส่งข้อมูลจาก `ProtectedRoute` ไปให้ `LoginPage` ทราบว่า ผู้ใช้ต้องการเข้าหน้าใดก่อนถูก Redirect

React Router รองรับข้อมูลลักษณะนี้ผ่าน `state` ของ Navigation โดยข้อมูลจะอยู่ใน Browser History Entry และอ่านจาก `location.state` ได้

> [!NOTE]
> Router State ไม่ใช่ Zustand State, Backend Session หรือข้อมูลใน URL มันเป็นข้อมูล Client-side ที่แนบไปกับ Navigation

## 2. รู้จัก useLocation

`useLocation()` ใช้อ่าน Location ปัจจุบันของ React Router:

```tsx
import { useLocation } from "react-router";

const Example = () => {
  const location = useLocation();

  return <p>{location.pathname}</p>;
};
```

สมมติ Browser อยู่ที่ URL:

```text
http://localhost:5173/employees?status=active#result
```

ค่าหลักใน Location จะเป็น:

| Property | ค่า | หน้าที่ |
| --- | --- | --- |
| `location.pathname` | `/employees` | Path ของ Route |
| `location.search` | `?status=active` | Query String |
| `location.hash` | `#result` | Fragment Identifier |
| `location.state` | Object หรือ `null` | ข้อมูลที่แนบมากับ Navigation |

เมื่อต้องการรักษา URL เดิมให้ครบ เราจึงรวมสามส่วนแรก:

```ts
const requestedUrl =
  location.pathname + location.search + location.hash;
```

ผลลัพธ์:

```text
/employees?status=active#result
```

## 3. ส่ง URL เดิมจาก ProtectedRoute

เปิด `src/routes/ProtectedRoute.tsx`

### ก่อนปรับปรุง

```tsx
if (authStatus !== "authenticated" || !user) {
  return <Navigate to="/login" replace />;
}
```

โค้ดนี้ Redirect ได้ แต่ไม่บอก `LoginPage` ว่าผู้ใช้มาจากหน้าใด

### หลังปรับปรุง

```tsx
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuthStore } from "../stores/useAuthStore";

const ProtectedRoute = () => {
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.authStatus);
  const location = useLocation();

  if (authStatus !== "authenticated" || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from:
            location.pathname +
            location.search +
            location.hash,
        }}
      />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
```

### state={{ from: ... }} ทำหน้าที่อะไร?

```tsx
<Navigate
  to="/login"
  state={{ from: "/employees" }}
/>
```

`Navigate` ส่งข้อมูลนี้ไปกับ Location ใหม่:

```ts
{
  from: "/employees";
}
```

`LoginPage` จึงสามารถอ่านค่าผ่าน `useLocation().state`

### ทำไมต้องเก็บ search และ hash?

หากเก็บเฉพาะ `pathname`:

```text
ก่อน Login: /employees?status=active#result
หลัง Login: /employees
```

Query String และ Hash จะหายไป การรวมทั้งสามส่วนทำให้กลับไป URL เดิมได้ครบ

### ทำไมใช้ replace?

`replace` แทนที่ History Entry ปัจจุบัน แทนการเพิ่ม Entry `/login` เข้า Stack โดยไม่จำเป็น

```text
push:     /employees → /login → /employees
replace:  /employees ─────────▶ /employees
```

> [!NOTE]
> แผนภาพเป็นภาพรวมเชิงแนวคิด ผลจริงขึ้นอยู่กับ History ก่อนเริ่ม Flow และ Navigation อื่นในแอป `replace` ไม่ได้ล้าง Browser History ทั้งหมด

## 4. ตรวจสอบ Router State อย่างปลอดภัย

`location.state` เป็นข้อมูลฝั่ง Client จึงไม่ควร Cast แล้วใช้งานทันที เราจะรับเป็น `unknown` และตรวจสอบก่อน:

```ts
function getRedirectPath(state: unknown): string {
  if (
    typeof state !== "object" ||
    state === null ||
    !("from" in state)
  ) {
    return "/dashboard";
  }

  const from = state.from;

  if (
    typeof from !== "string" ||
    !from.startsWith("/") ||
    from.startsWith("//") ||
    from.includes("\\")
  ) {
    return "/dashboard";
  }

  return from;
}
```

### เงื่อนไขที่ตรวจสอบ

| เงื่อนไข | เหตุผล |
| --- | --- |
| State ต้องเป็น Object และไม่ใช่ `null` | จึงตรวจ Property ได้ |
| ต้องมี Property `from` | ยืนยันรูปแบบข้อมูลเบื้องต้น |
| `from` ต้องเป็น `string` | ป้องกัน Type ที่ไม่คาดคิด |
| ต้องเริ่มด้วย `/` | รับเฉพาะ Path ภายในแอป |
| ต้องไม่เริ่มด้วย `//` | ปฏิเสธ Network-path Reference |
| ต้องไม่มี Backslash | ลดรูปแบบ Path ที่กำกวม |
| ไม่ผ่านเงื่อนไข | ใช้ Fallback `/dashboard` |

ตัวอย่างผลลัพธ์:

| Router State | Redirect Path |
| --- | --- |
| `null` | `/dashboard` |
| `{ from: "/employees" }` | `/employees` |
| `{ from: "/dashboard" }` | `/dashboard` |
| `{ from: "https://example.com" }` | `/dashboard` |
| `{ message: "Hello" }` | `/dashboard` |

> [!IMPORTANT]
> การตรวจนี้เหมาะกับ Workshop แต่ Production ควรพิจารณา Allowlist ของ Routes ที่อนุญาตด้วย OWASP แนะนำให้ตรวจสอบปลายทาง Redirect และจำกัด Path เมื่อแอปอนุญาตเฉพาะบาง Endpoint

## 5. Navigate หลัง Login สำเร็จ

`useNavigate()` คืนฟังก์ชันสำหรับสั่ง Navigation จาก Event Handler หรือ Effect:

```tsx
import { useNavigate } from "react-router";

const navigate = useNavigate();

navigate("/dashboard", { replace: true });
```

### เลือกเครื่องมือให้เหมาะกับสถานการณ์

| วิธี | เหมาะกับ |
| --- | --- |
| `<Navigate />` | Redirect จากเงื่อนไขระหว่าง Render |
| `useNavigate()` | Programmatic Navigation จาก Event/Effect |
| `<Link />` | ผู้ใช้คลิกลิงก์เพื่อเปลี่ยนหน้า |

### Sequence หลัง Guest เปิด Protected Route

```mermaid
sequenceDiagram
  actor Guest
  participant Protected as ProtectedRoute
  participant Login as LoginPage
  participant Store as Zustand Auth Store
  participant Router as React Router

  Guest->>Protected: เปิด /employees?status=active
  Protected->>Login: Navigate /login<br/>state.from = requested URL
  Login->>Store: login(credentials)
  Store-->>Login: user + authenticated
  Login->>Login: validate location.state.from
  Login->>Router: navigate(redirectTo, replace)
  Router-->>Guest: แสดง URL เดิม
```

### LoginPage ฉบับสมบูรณ์

เปิด `src/pages/LoginPage.tsx`:

```tsx
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import LoginForm from "../components/LoginForm";
import { useAuthStore } from "../stores/useAuthStore";

function getRedirectPath(state: unknown): string {
  if (typeof state !== "object" || state === null || !("from" in state)) {
    return "/dashboard";
  }

  const from = state.from;

  if (
    typeof from !== "string" ||
    !from.startsWith("/") ||
    from.startsWith("//") ||
    from.includes("\\")
  ) {
    return "/dashboard";
  }

  return from;
}

const LoginPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.authStatus);

  const redirectTo = getRedirectPath(location.state);

  const hasValidFrom =
    typeof location.state === "object" &&
    location.state !== null &&
    "from" in location.state &&
    location.state.from === redirectTo;

  useEffect(() => {
    if (authStatus === "authenticated" && user) {
      void navigate(redirectTo, { replace: true });
    }
  }, [authStatus, user, redirectTo, navigate]);

  if (authStatus === "authenticated" && user) {
    return <p>Redirecting...</p>;
  }

  return (
    <>
      {hasValidFrom && (
        <p>After login, you will return to {redirectTo}</p>
      )}
      <LoginForm />
    </>
  );
};

export default LoginPage;
```

### อ่าน Redirect Path

```ts
const redirectTo = getRedirectPath(location.state);
```

หาก ProtectedRoute ส่ง `{ from: "/employees" }` ผลลัพธ์คือ:

```ts
redirectTo === "/employees";
```

หากไม่มี State หรือข้อมูลไม่ผ่านการตรวจสอบ จะใช้ `/dashboard`

### ตรวจว่ามี from ที่ถูกต้องจริงหรือไม่

```ts
const hasValidFrom =
  typeof location.state === "object" &&
  location.state !== null &&
  "from" in location.state &&
  location.state.from === redirectTo;
```

ตัวแปรนี้ช่วยให้ข้อความปลายทางแสดงเฉพาะเมื่อ Router State มี `from` ที่ผ่านการตรวจสอบ ไม่ใช่เพียงตรวจว่า State ไม่เป็น `null`

### รอ Authentication State เปลี่ยน

```tsx
useEffect(() => {
  if (authStatus === "authenticated" && user) {
    void navigate(redirectTo, { replace: true });
  }
}, [authStatus, user, redirectTo, navigate]);
```

เมื่อ Zustand เปลี่ยน `authStatus` และ `user`, `LoginPage` Re-render แล้ว Effect จึงนำทางไปยัง URL ที่บันทึกไว้

> [!TIP]
> ไม่ควรเรียก `navigate()` โดยตรงระหว่าง Render เพราะ Navigation เป็น Side Effect จึงเหมาะกับ Effect หรือ Event Handler

## 6. แยกหน้าที่ของ Route, Page และ Form

Workshop นี้ไม่ต้องแก้ `LoginForm.tsx`

```tsx
const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
  event.preventDefault();
  void login({ email, password });
};
```

แต่ละส่วนรับผิดชอบคนละเรื่อง:

| ส่วน | หน้าที่ |
| --- | --- |
| `ProtectedRoute` | ตรวจ Authentication และจดจำ URL เดิม |
| `LoginForm` | รับ Credentials และเรียก Login Action |
| `useAuthStore` | จัดการ Login State และ Current User |
| `LoginPage` | อ่าน Router State และ Navigate หลัง Login |
| `AdminRoute` | ตรวจ Role ก่อนแสดง Admin Page |

การแยกหน้าที่ทำให้ Form ไม่ต้องรู้เรื่อง Redirect และ Route Guard ไม่ต้องรู้รายละเอียดการ Submit Form

### Routes หลักไม่ต้องเปลี่ยน

```tsx
<Route path="/login" element={<LoginPage />} />

<Route element={<ProtectedRoute />}>
  <Route path="/dashboard" element={<DashboardPage />} />
  <Route path="/profile" element={<AuthProfile />} />
  <Route path="/employees" element={<EmployeePage />} />

  <Route path="/forbidden" element={<ForbiddenPage />} />

  <Route element={<AdminRoute />}>
    <Route path="/admin" element={<AdminPage />} />
  </Route>
</Route>
```

ไฟล์หลักที่เปลี่ยนมีเพียง:

- `ProtectedRoute.tsx` — ส่ง URL เดิมผ่าน Router State
- `LoginPage.tsx` — ตรวจ State และ Navigate หลัง Login

## 7. ทดสอบ Redirect, Role และ History

### ตารางผลลัพธ์ที่คาดหวัง

| สถานการณ์ | ผลหลัง Login |
| --- | --- |
| Guest เปิด `/employees` แล้ว Login เป็น USER | `/employees` |
| Guest เปิด `/profile` แล้ว Login เป็น USER | `/profile` |
| Guest เปิด `/admin` แล้ว Login เป็น ADMIN | `/admin` |
| Guest เปิด `/admin` แล้ว Login เป็น USER | `/forbidden` |
| เปิด `/login` โดยตรงแล้ว Login | `/dashboard` |
| Login ไม่สำเร็จ | ยังอยู่ `/login` |

กรณี USER ถูกนำกลับ `/admin`, `AdminRoute` จะตรวจ Role แล้วส่งต่อไป `/forbidden`

```mermaid
flowchart TD
  GUEST["Guest เปิด /admin"] --> PROTECTED{"Authenticated?"}
  PROTECTED -- "No" --> LOGIN["/login<br/>state.from = /admin"]
  LOGIN --> ROLE{"Role หลัง Login"}
  ROLE -- "ADMIN" --> ADMIN["/admin"]
  ROLE -- "USER" --> GUARD["AdminRoute"]
  GUARD --> FORBIDDEN["/forbidden"]

  classDef guest fill:#172554,stroke:#60a5fa,color:#dbeafe
  classDef decision fill:#422006,stroke:#fbbf24,color:#fef3c7
  classDef allowed fill:#052e2b,stroke:#2dd4bf,color:#ccfbf1
  classDef denied fill:#450a0a,stroke:#fb7185,color:#ffe4e6

  class GUEST,LOGIN guest
  class PROTECTED,ROLE,GUARD decision
  class ADMIN allowed
  class FORBIDDEN denied
```

นี่คือพฤติกรรมที่ถูกต้อง เพราะการจดจำ Redirect Path ไม่ได้ให้สิทธิ์เพิ่ม

### ทดสอบ Query String และ Hash

เปิด URL:

```text
/employees?status=active#result
```

หลัง Login ควรกลับไป URL เดิมครบทั้งสามส่วน

### Browser History

มีการใช้ `replace` สองจุด:

```tsx
// ProtectedRoute
<Navigate to="/login" replace state={{ from: requestedUrl }} />

// LoginPage
navigate(redirectTo, { replace: true });
```

จึงไม่ทิ้ง `/login` เป็น History Entry ที่ไม่จำเป็นใน Redirect Flow แต่ `replace` ไม่ได้ล้าง History ทั้งหมดและไม่ใช่มาตรการรักษาความปลอดภัย

### ข้อจำกัดของ location.state

`location.state` ผูกกับ History Entry ไม่ได้อยู่ใน URL ที่ Copy หรือ Bookmark ได้ หากผู้ใช้เปิด `/login` โดยตรงจากลิงก์ใหม่ จะไม่มี `from` และระบบจะใช้ `/dashboard`

## 8. ขอบเขตด้าน Security

### Redirect Validation

Router State เป็นข้อมูล Client-side ที่ถูกปรับแต่งได้ การส่งค่าจาก State เข้า `navigate()` โดยไม่ตรวจสอบอาจสร้าง Unsafe Redirect Flow

Workshop นี้รับเฉพาะ Path ที่ดูเป็น Relative Path ภายในแอป แต่ระบบ Production ที่มี Routes ชัดเจนควรใช้ Allowlist เช่น:

```ts
const allowedRedirects = new Set([
  "/dashboard",
  "/profile",
  "/employees",
  "/admin",
]);
```

หากต้องรองรับ Query/Hash หรือ Dynamic Routes ควร Parse และตรวจ Route อย่างเป็นระบบแทนการเปรียบเทียบ String แบบง่าย

### Redirect ไม่ใช่ Authorization

แม้ `AdminRoute` จะส่ง USER ไป `/forbidden`, ผู้ใช้ยังควบคุม JavaScript และ Zustand State ใน Browser ได้ Backend จึงต้องตรวจ Session และ Role ของทุก Admin API

```text
Frontend Route Guard → UX และ Navigation
Backend Authorization → การบังคับสิทธิ์จริง
```

> [!WARNING]
> ห้ามใช้ `location.state`, Zustand Role หรือการซ่อน Component เป็นหลักฐานยืนยันสิทธิ์ฝั่ง Backend

## 9. Workshop Challenge

ปรับ Redirect flow โดยไม่เพิ่ม Library หรือ Backend API ใหม่

### ภารกิจที่ต้องทำ

**ความคืบหน้า: 8/8**

- [x] เพิ่ม `useLocation` ใน `ProtectedRoute`
- [x] ส่ง Path เดิมผ่าน `<Navigate state>`
- [x] เก็บ Pathname, Query String และ Hash
- [x] ปรับ `LoginPage` ให้อ่าน `state.from`
- [x] ตรวจสอบ Redirect Path และกำหนด Fallback
- [x] ใช้ `useNavigate` หลัง Login สำเร็จ
- [x] แสดงข้อความปลายทางเมื่อมี `from` ที่ถูกต้อง
- [x] รองรับ Role Guard หลัง Redirect กลับ `/admin`

### Challenge A — รักษา Query String

เปิด:

```text
/employees?status=active
```

หลัง Login ตรวจว่า `?status=active` ยังคงอยู่

<details>
<summary><strong>เปิดคำใบ้</strong></summary>

รวม `location.search` เข้ากับ Path ที่บันทึก:

```ts
location.pathname + location.search + location.hash
```

</details>

### Challenge B — แสดงปลายทางหลัง Login

แสดงข้อความต่อไปนี้เฉพาะเมื่อมี `from` ที่ผ่านการตรวจสอบ:

```text
After login, you will return to /employees
```

<details>
<summary><strong>เปิดคำใบ้</strong></summary>

อย่าตรวจเพียง `location.state !== null` เพราะ State อาจไม่มี `from` ให้ตรวจว่า Property มีอยู่และค่าตรงกับ `redirectTo` ที่ผ่าน `getRedirectPath()` แล้ว

</details>

### Challenge C — ทดสอบ User ที่ไม่มีสิทธิ์

ให้ Guest เปิด `/admin` แล้ว Login ด้วยบัญชี USER อธิบายว่าเหตุใดระบบจึงไป `/forbidden` แม้ Login สำเร็จ

<details>
<summary><strong>เปิดคำอธิบาย</strong></summary>

`LoginPage` มีหน้าที่นำผู้ใช้กลับ URL เดิม แต่ `AdminRoute` ยังตรวจ Role ตามปกติ เมื่อ Role เป็น USER จึงปฏิเสธหน้า Admin และส่งไป `/forbidden`

</details>

## 10. คำถามทบทวน

### 1. useLocation และ useNavigate ทำหน้าที่ต่างกันอย่างไร?

- A. `useLocation` อ่าน Location ปัจจุบัน ส่วน `useNavigate` สั่ง Navigation
- B. ทั้งสองใช้ประกาศ Route เท่านั้น
- C. `useLocation` จัดการ Cookie ส่วน `useNavigate` จัดการ Session

<details>
<summary><strong>ดูคำตอบ</strong></summary>

**คำตอบ: A** — `useLocation` ให้ข้อมูลของตำแหน่งปัจจุบัน ส่วน `useNavigate` ให้ฟังก์ชันสำหรับเปลี่ยนตำแหน่ง

</details>

### 2. ทำไมต้องส่ง state={{ from: ... }} ไปหน้า Login?

- A. เพื่อเก็บ Session ID
- B. เพื่อจำ URL ที่ผู้ใช้ต้องการเข้าก่อนถูก Redirect
- C. เพื่อบังคับให้ Backend ยอมรับ Login

<details>
<summary><strong>ดูคำตอบ</strong></summary>

**คำตอบ: B** — `LoginPage` อ่าน `from` แล้วนำผู้ใช้กลับหลัง Authentication สำเร็จ

</details>

### 3. หาก USER ถูก Redirect กลับ /admin ควรเกิดอะไรขึ้น?

- A. แสดง Admin Page เพราะ Login สำเร็จแล้ว
- B. ส่งไป `/forbidden` เพราะไม่มี Role ADMIN
- C. Logout โดยอัตโนมัติ

<details>
<summary><strong>ดูคำตอบ</strong></summary>

**คำตอบ: B** — Authentication ยืนยันตัวตน แต่ Authorization ยังคงต้องตรวจว่าผู้ใช้มีสิทธิ์เข้าหน้า Admin หรือไม่

</details>

## สิ่งที่ต้องส่งก่อนขึ้น Workshop 07.3.4

1. `src/routes/ProtectedRoute.tsx` — ส่ง URL เดิมผ่าน Router State
2. `src/pages/LoginPage.tsx` — ตรวจ State และ Navigate หลัง Login
3. ผลการทดสอบ `/employees`, `/profile` และ `/admin`
4. ผลการทดสอบ Query String, Login Failure และ Browser Back
5. คำตอบของคำถามทบทวนทั้งสามข้อ

สิ่งที่จะตรวจ:

- การใช้ `useLocation`, `<Navigate state>` และ `useNavigate`
- การรักษา Pathname, Search และ Hash
- Type Narrowing ของ `location.state`
- Fallback เมื่อไม่มีหรือได้รับ Redirect Path ที่ไม่ถูกต้อง
- การใช้ `replace` และผลต่อ Browser History
- ลำดับการทำงานร่วมกับ `AdminRoute`
- ความเข้าใจว่า Redirect ไม่ใช่ Authorization

## เตรียมพร้อมสำหรับ Workshop ถัดไป

Workshop 07.3.4 จะย้ายการบังคับสิทธิ์ไปยัง Backend ด้วย Authentication และ Authorization Middleware:

```text
requireAuth → ตรวจ Session
requireRole("ADMIN") → ตรวจ Role
```

เป้าหมายคือให้ USER ที่เรียก Admin API ได้รับ HTTP `403` แม้จะปรับ Role ใน Zustand หรือหลบ Frontend Route Guard ได้

## แหล่งข้อมูลเพิ่มเติม

- [React Router: useLocation](https://reactrouter.com/api/hooks/useLocation)
- [React Router: useNavigate](https://reactrouter.com/api/hooks/useNavigate)
- [React Router: Navigate](https://reactrouter.com/api/components/Navigate)
- [React Router: Link State](https://reactrouter.com/api/components/Link#state)
- [OWASP: Unvalidated Redirects and Forwards](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)
- [OWASP: Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

### ไฟล์ภาพและ Diagram

- [ภาพ Redirect After Login](../../../assets-repo/images/workshop07-03c-redirect-after-login-hero.png)
- [Flowchart: Redirect ก่อนและหลังปรับปรุง](../../../assets-repo/diagrams/workshop07-03c-redirect-flow.mmd)
- [Sequence Diagram: Login และ Redirect](../../../assets-repo/diagrams/workshop07-03c-login-redirect-sequence.mmd)
- [Flowchart: Role Guard หลัง Redirect](../../../assets-repo/diagrams/workshop07-03c-role-redirect-flow.mmd)

Mermaid แสดงเป็นแผนภาพบน GitHub และ Markdown Viewer ที่รองรับ ส่วนไฟล์ `.mmd` เก็บต้นฉบับสำหรับแก้ไขหรือ Export ต่อไว้ใน `assets-repo`

---

<div align="center">

  **ถัดไป:** Workshop 07.3.4 — Backend Authorization Middleware

  [← Workshop 07.3.2](../workshop07-03b-role_based_route/README.md) · [กลับสู่หน้าหลัก](../../../README.md)

</div>
