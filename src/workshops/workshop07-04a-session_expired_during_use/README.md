<div align="center">

  # Workshop 07.4.1: Session Expired During Use

  รับมือ Session ที่หมดอายุขณะผู้ใช้ยังเปิดหน้าเว็บอยู่  
  แยก `401`, `403` และ Error อื่นให้ UI ตอบสนองอย่างถูกต้อง

  ![Level](https://img.shields.io/badge/Level-Intermediate-F59E0B)
  ![Zustand](https://img.shields.io/badge/Zustand-5-4338CA?logo=react&logoColor=white)
  ![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
  ![Security](https://img.shields.io/badge/Auth-Session_Expiry-DC2626?logo=owasp&logoColor=white)

  [← Workshop 07.3.4](../workshop07-03d-backend_auth_middleware/README.md) · [หน้าหลัก](../../../README.md) · [MDN: HTTP 401](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/401)

  <br />
  <br />

  <img src="../../../assets-repo/images/workshop07-04a-session-expired-hero.png" alt="Admin Dashboard ตรวจพบว่า Session หมดอายุจาก Protected API ก่อนล้าง Zustand State และ Redirect ไปหน้า Login" width="900" />

</div>

---

## เกี่ยวกับ Workshop

Workshop ก่อนหน้าทำให้ระบบ Login, Restore Session, Logout, Protected Route, Role-based Route และ Backend Authorization ทำงานครบแล้ว แต่ยังมีช่องว่างสำคัญ:

> ผู้ใช้เปิดหน้า `/admin` ค้างไว้จน Session ฝั่ง Server หมดอายุ แต่ Zustand ยังจำว่า `authenticated`

เมื่อหน้าเดิมเรียก Protected API อีกครั้ง Backend จะตอบ `401` เราจึงต้องซิงก์ Client State ให้กลับมาตรงกับความจริงฝั่ง Server โดยไม่สับสนกับ `403` หรือ Network Error

ใน Workshop นี้เราจะสร้างเส้นทางดังนี้:

```text
Protected API ตอบ 401
        ↓
Service สร้าง ApiHttpError
        ↓
AdminPage ตรวจ status
        ↓
sessionExpired() ล้าง Auth State
        ↓
ProtectedRoute ส่งไป /login
```

> [!IMPORTANT]
> Backend เป็นแหล่งข้อมูลจริงของ Session เพราะ Zustand รู้เพียงสถานะล่าสุดที่เคยได้รับ ไม่รู้เองว่า Session ฝั่ง Server หมดอายุเมื่อใด

---

## เป้าหมายการเรียนรู้

หลังจบ Workshop นี้ คุณจะสามารถ:

- อธิบายกรณีที่ Client State กับ Server Session ไม่ตรงกันได้
- แยกความหมายและพฤติกรรมของ `401`, `403` และ Error อื่น
- สร้าง Custom Error ที่เก็บ HTTP Status อย่างปลอดภัย
- เพิ่ม Synchronous Action ใน Zustand สำหรับ Session Expiration
- จัดการ `401` จาก Protected API โดยไม่ทำให้ทุก Error กลายเป็น Logout
- Reload ข้อมูลและ Cleanup Async Effect ได้ถูกต้อง
- ทดสอบ Session Expiration โดยดูผลจาก Network จริง

---

## สารบัญ

1. [ปัญหา: Client ยัง Login แต่ Server ไม่รู้จักแล้ว](#1-ปัญหา-client-ยัง-login-แต่-server-ไม่รู้จักแล้ว)
2. [แยก 200, 401, 403 และ Error อื่น](#2-แยก-200-401-403-และ-error-อื่น)
3. [สร้าง ApiHttpError](#3-สร้าง-apihttperror)
4. [ปรับ Admin Service](#4-ปรับ-admin-service)
5. [เพิ่ม sessionExpired ใน Zustand](#5-เพิ่ม-sessionexpired-ใน-zustand)
6. [ให้ AdminPage จัดการ 401](#6-ให้-adminpage-จัดการ-401)
7. [เพิ่มปุ่ม Reload สำหรับทดลอง](#7-เพิ่มปุ่ม-reload-สำหรับทดลอง)
8. [ทำความเข้าใจ Data Flow](#8-ทำความเข้าใจ-data-flow)
9. [ทดสอบทีละสถานการณ์](#9-ทดสอบทีละสถานการณ์)
10. [ข้อควรระวัง](#10-ข้อควรระวัง)
11. [Workshop Challenge](#11-workshop-challenge)
12. [คำถามทบทวน](#12-คำถามทบทวน)

---

## 1. ปัญหา: Client ยัง Login แต่ Server ไม่รู้จักแล้ว

Zustand เก็บข้อมูลอยู่ใน Browser ส่วน Session เก็บข้อมูลหลักอยู่ฝั่ง Server และอาศัย Cookie เพื่ออ้างถึง Session นั้น ทั้งสองส่วนจึงหมดอายุไม่พร้อมกันได้

ตัวอย่างสถานการณ์:

1. ผู้ใช้ Login เป็น `ADMIN`
2. Zustand เก็บ `user` และ `authStatus: "authenticated"`
3. ผู้ใช้เปิด `/admin` ค้างไว้
4. Session หรือ Cookie หมดอายุ
5. หน้ายังไม่ Refresh จึงยังเห็น State เก่า
6. ผู้ใช้กด Reload Admin Summary
7. Backend ไม่พบ Session User และตอบ `401`

```mermaid
flowchart LR
  LOGIN["Login สำเร็จ"] --> STATE["Zustand<br/>authenticated"]
  LOGIN --> SESSION["Server Session<br/>ยังใช้งานได้"]
  SESSION --> TIME["เวลาผ่านไป"]
  TIME --> EXPIRED["Session หมดอายุ"]
  STATE --> STALE["Client State<br/>ยังเป็น authenticated"]
  EXPIRED --> REQUEST["เรียก Protected API"]
  STALE --> REQUEST
  REQUEST --> R401["401 Unauthenticated"]

  classDef client fill:#172554,stroke:#60a5fa,color:#dbeafe
  classDef server fill:#052e2b,stroke:#2dd4bf,color:#ccfbf1
  classDef warning fill:#450a0a,stroke:#fb7185,color:#ffe4e6
  class LOGIN,STATE,STALE client
  class SESSION,TIME server
  class EXPIRED,REQUEST,R401 warning
```

[เปิดต้นฉบับ Mermaid](../../../assets-repo/diagrams/workshop07-04a-stale-session-flow.mmd)

### Source of Truth อยู่ที่ไหน?

| ข้อมูล | ผู้ตัดสินหลัก |
|---|---|
| สิ่งที่ UI เคยรู้ล่าสุด | Zustand |
| Session ยังมีอยู่หรือไม่ | Backend + Session Store |
| Request นี้ผ่าน Authentication หรือไม่ | Backend Middleware |
| User มีสิทธิ์ใช้ Resource หรือไม่ | Backend Authorization |

เมื่อ Protected API ตอบ `401` ข้อมูลใหม่จาก Backend ต้องมีน้ำหนักมากกว่า State เก่าใน Browser

---

## 2. แยก 200, 401, 403 และ Error อื่น

อย่าจัดการทุก Error เหมือนกัน เพราะแต่ละสถานะบอกปัญหาคนละประเภท

| ผลจาก Admin API | ความหมายใน Workshop นี้ | สิ่งที่ Frontend ทำ |
|---|---|---|
| `200 OK` | Request สำเร็จ | แสดง Admin Summary |
| `401 Unauthorized` | ไม่มี Session ที่ใช้ยืนยันตัวตนได้ | เรียก `sessionExpired()` แล้วกลับ Login |
| `403 Forbidden` | ยืนยันตัวตนแล้ว แต่ไม่มีสิทธิ์ Admin | แสดง Error และยังคง Login |
| `5xx` | Backend ประมวลผลผิดพลาด | แสดง Error โดยไม่สรุปว่า Session หมด |
| Network Error | ติดต่อ Backend ไม่ได้ | แสดง Error โดยไม่ล้าง User |

```mermaid
flowchart TD
  RESPONSE{"ผลจาก Protected API"}
  RESPONSE -- "200" --> DATA["แสดงข้อมูล"]
  RESPONSE -- "401" --> RESET["sessionExpired()"]
  RESET --> LOGIN["ProtectedRoute → /login"]
  RESPONSE -- "403" --> DENIED["แสดง Permission denied<br/>ยัง Login อยู่"]
  RESPONSE -- "5xx / Network" --> ERROR["แสดง Error<br/>ยังไม่ตัดสินว่า Logout"]

  classDef decision fill:#422006,stroke:#fbbf24,color:#fef3c7
  classDef success fill:#052e2b,stroke:#2dd4bf,color:#ccfbf1
  classDef auth fill:#450a0a,stroke:#fb7185,color:#ffe4e6
  classDef error fill:#172554,stroke:#60a5fa,color:#dbeafe
  class RESPONSE decision
  class DATA success
  class RESET,LOGIN,DENIED auth
  class ERROR error
```

[เปิดต้นฉบับ Mermaid](../../../assets-repo/diagrams/workshop07-04a-status-handling.mmd)

> [!NOTE]
> ชื่อมาตรฐานของ `401` คือ “Unauthorized” แต่ในทางปฏิบัติหมายถึง Request ขาด Authentication Credential ที่ใช้ได้ ส่วน `403` คือ Server เข้าใจ Request แต่ไม่อนุญาตให้ทำงานนั้น

---

## 3. สร้าง ApiHttpError

ถ้า Service ใช้เพียง `throw new Error("Session expired")` Component จะต้องเดาความหมายจากข้อความ ซึ่งเปราะและแก้ไขยาก

สร้างไฟล์ `src/services/ApiHttpError.ts`:

```ts
export class ApiHttpError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiHttpError";
  }
}
```

ทดลองใช้งาน:

```ts
const error = new ApiHttpError(401, "Session expired");

error.status; // 401
error.message; // "Session expired"
error instanceof ApiHttpError; // true
```

### ทำไมต้อง `extends Error`?

- ใช้ `instanceof ApiHttpError` แยก Error ประเภทนี้ได้
- ยังคงมี `message`, `stack` และพฤติกรรมมาตรฐานของ JavaScript Error
- แยกข้อมูลสำหรับโปรแกรม (`status`) ออกจากข้อความสำหรับมนุษย์ (`message`)

### เขียนแบบย่อด้วย Parameter Property

TypeScript สามารถย่อได้ดังนี้:

```ts
export class ApiHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiHttpError";
  }
}
```

สองรูปแบบให้ผลเหมือนกัน เลือกใช้ให้สอดคล้องกับ Style ของโปรเจกต์

---

## 4. ปรับ Admin Service

เปิด `src/services/adminService.ts` แล้วแยก HTTP Status ก่อนตรวจ `response.ok`:

```ts
import { ApiHttpError } from "./ApiHttpError";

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
    throw new ApiHttpError(401, "Session expired");
  }

  if (response.status === 403) {
    throw new ApiHttpError(403, "Permission denied");
  }

  if (!response.ok) {
    throw new ApiHttpError(
      response.status,
      "Unable to load admin summary",
    );
  }

  return (await response.json()) as AdminSummary;
}
```

### จุดสำคัญ

- URL ต้องขึ้นต้นด้วย `/` เพื่อเรียกจาก Root ไม่ใช่ต่อท้าย `/admin`
- `credentials: "include"` ทำให้ Request ส่ง Cookie ไปด้วย
- `cache: "no-store"` ลดโอกาสเห็น Response เก่าระหว่าง Workshop
- ตรวจ `401` และ `403` ก่อน `!response.ok` เพื่อเก็บความหมายเฉพาะไว้

> [!WARNING]
> `as AdminSummary` ช่วยตรวจ TypeScript ตอนเขียนโค้ด แต่ไม่ได้ Validate JSON ขณะ Runtime การตรวจ Schema จริงเป็นอีกหัวข้อหนึ่ง

---

## 5. เพิ่ม sessionExpired ใน Zustand

เพิ่ม Action ใน `AuthStore`:

```ts
interface AuthStore {
  // State และ Actions เดิม
  sessionExpired: () => void;
}
```

แล้วเพิ่ม implementation:

```ts
sessionExpired: () => {
  set({
    user: null,
    authStatus: "unauthenticated",
    error: null,
  });
},
```

### ทำไม Action นี้คืน `void`?

เพราะเปลี่ยน Zustand State ทันทีและไม่ส่ง HTTP Request จึงไม่มีงาน Async ที่ผู้เรียกต้องรอ

### ทำไมไม่เรียก `logout()`?

| `sessionExpired()` | `logout()` |
|---|---|
| Server แจ้งแล้วว่า Session ใช้ไม่ได้ | ผู้ใช้ตั้งใจออกจากระบบ |
| เปลี่ยน Client State เท่านั้น | เรียก Logout API เพื่อทำลาย Session |
| คืน `void` | คืน `Promise<void>` |
| ไม่ต้องรอ Network | ต้องจัดการ Loading และ Error |

หลัง `sessionExpired()` ทำงาน `ProtectedRoute` จะเห็นว่าไม่มี User ที่ผ่าน Authentication และ Redirect ไป `/login` พร้อม `state.from` ตาม Workshop 07.3.3

---

## 6. ให้ AdminPage จัดการ 401

เพิ่ม Custom Error และ Zustand Action:

```tsx
import { ApiHttpError } from "../services/ApiHttpError";
import { useAuthStore } from "../stores/useAuthStore";

const sessionExpired = useAuthStore(
  (state) => state.sessionExpired,
);
```

จากนั้นแยก `401` ใน Effect:

```tsx
useEffect(() => {
  let ignore = false;

  setSummary(null);
  setError(null);

  void getAdminSummaryApi()
    .then((data) => {
      if (!ignore) setSummary(data);
    })
    .catch((error: unknown) => {
      if (ignore) return;

      if (error instanceof ApiHttpError && error.status === 401) {
        sessionExpired();
        return;
      }

      setError(
        error instanceof Error
          ? error.message
          : "Unable to load admin summary",
      );
    });

  return () => {
    ignore = true;
  };
}, [refreshKey, sessionExpired]);
```

### สิ่งที่ Effect นี้รับประกัน

1. ล้าง Summary และ Error เก่าก่อน Request ใหม่
2. ไม่อัปเดต Local State หลัง Effect ถูก Cleanup
3. ล้าง Auth State เฉพาะ `401`
4. `403`, `5xx` และ Network Error แสดงข้อความโดยยังไม่ Logout
5. Dependency Array มี Reactive Value ที่ Effect ใช้ครบ

> [!NOTE]
> ตัวแปร `ignore` ป้องกัน Response ของ Effect ที่ Cleanup แล้วมาอัปเดต Component นี้ แต่ยังไม่ใช่ระบบจัดการ Race Condition ของ Async Action ทุกตัว หัวข้อนั้นอยู่ใน Workshop 07.4.2

---

## 7. เพิ่มปุ่ม Reload สำหรับทดลอง

Session หมดอายุจากเวลาที่ผ่านไปไม่ได้ทำให้ `useEffect` เรียก API ใหม่เอง เราจึงใช้ Counter เป็น Trigger สำหรับ Workshop นี้

เพิ่ม State:

```tsx
const [refreshKey, setRefreshKey] = useState(0);
```

เพิ่ม `refreshKey` ใน Dependency Array:

```tsx
}, [refreshKey, sessionExpired]);
```

เพิ่มปุ่ม:

```tsx
<button
  type="button"
  onClick={() => setRefreshKey((value) => value + 1)}
>
  Reload Admin Summary
</button>
```

เมื่อกดปุ่ม:

```text
refreshKey เปลี่ยน
  → Effect ทำงานใหม่
  → GET /api/admin/summary
  → จัดการ Response ตาม HTTP Status
```

ควรวาง `<h1>` และลิงก์กลับ Dashboard นอกเงื่อนไข `{summary ? ...}` เพื่อให้ผู้ใช้ยังเห็นชื่อหน้าและมีทางออกเมื่อ API ผิดพลาด

---

## 8. ทำความเข้าใจ Data Flow

```mermaid
sequenceDiagram
  actor User
  participant Page as AdminPage
  participant API as adminService
  participant Server as Express API
  participant Store as Zustand Auth Store
  participant Route as ProtectedRoute

  User->>Page: กด Reload Admin Summary
  Page->>API: getAdminSummaryApi()
  API->>Server: GET /api/admin/summary + Cookie
  Server-->>API: 401 Unauthenticated
  API-->>Page: throw ApiHttpError(401)
  Page->>Store: sessionExpired()
  Store->>Store: user = null<br/>authStatus = unauthenticated
  Store-->>Route: Subscriber ได้ State ใหม่
  Route-->>User: Redirect ไป /login<br/>พร้อม state.from
```

[เปิดต้นฉบับ Mermaid](../../../assets-repo/diagrams/workshop07-04a-session-expiry-sequence.mmd)

### ใครรับผิดชอบอะไร?

| Layer | หน้าที่ |
|---|---|
| Express Middleware | ตัดสินว่า Session ยังใช้ได้หรือไม่ |
| Service | แปลง HTTP Response เป็น Data หรือ Typed Error |
| Component | ตัดสินใจตามบริบทของหน้าปัจจุบัน |
| Zustand Store | เปลี่ยน Global Authentication State |
| ProtectedRoute | Redirect เมื่อ State ไม่ผ่านเงื่อนไข |

การแยกหน้าที่นี้ช่วยไม่ให้ Service รู้เรื่อง Router และไม่ให้ Component ต้องอ่านรายละเอียด Response ซ้ำทุกจุด

---

## 9. ทดสอบทีละสถานการณ์

### 9.1 เตรียม Session อายุสั้น

เปลี่ยน `cookie.maxAge` ใน Express เป็น 10 วินาทีชั่วคราว:

```ts
cookie: {
  maxAge: 10 * 1000,
},
```

> [!CAUTION]
> `maxAge` มีหน่วยเป็นมิลลิวินาที และควรคืนค่าปกติหลังทดสอบ

### 9.2 ทดสอบ Session หมดอายุ

1. Login ด้วยบัญชี `ADMIN`
2. เปิด `/admin` และรอให้ Summary โหลดสำเร็จ
3. รอจน Cookie หมดอายุโดยไม่ Refresh หน้า
4. กด **Reload Admin Summary**
5. เปิด DevTools → Network
6. ยืนยันว่า `/api/admin/summary` ตอบ `401`
7. ยืนยันว่า Zustand เปลี่ยนเป็น `unauthenticated`
8. ยืนยันว่า Router ส่งไป `/login`
9. Login เป็น `ADMIN` อีกครั้งและตรวจว่า `state.from` ส่งกลับ `/admin`

### 9.3 ทดสอบสถานการณ์อื่น

| วิธีทดสอบ | ผลที่ควรได้ |
|---|---|
| ADMIN เรียก API ตามปกติ | `200`; แสดง Summary |
| USER เรียก `/api/admin/summary` โดยตรง | `403`; ไม่เรียก `sessionExpired()` |
| ปิด Backend แล้ว Reload | Network Error; แสดง Error และไม่สรุปว่า Session หมด |
| ทำให้ Handler ตอบ `500` | แสดง Error; User ยังอยู่ใน Store |

กรณี USER ปกติจะถูก `AdminRoute` ส่งไป `/forbidden` ก่อนเข้า `AdminPage` จึงควรทดสอบ `403` ผ่าน DevTools, Browser Console หรือ REST Client ขณะที่ Login เป็น USER

### Test Matrix

| Case | HTTP | `user` หลัง Response | หน้าที่คาดหวัง |
|---|---:|---|---|
| Session ปกติ + ADMIN | 200 | คงเดิม | `/admin` |
| Session หมดอายุ | 401 | `null` | `/login` |
| Session ปกติ + USER | 403 | คงเดิม | แสดง Forbidden/Error |
| Backend ล่ม | ไม่มี Response | คงเดิม | แสดง Network Error |

---

## 10. ข้อควรระวัง

### อย่าใช้กฎ “ทุก 401 = Session หมด” แบบไม่ดูบริบท

Login API อาจตอบ `401` เมื่อ Email หรือ Password ไม่ถูกต้อง กรณีนั้นไม่ใช่ Session Expiration และไม่ควรใช้ flow เดียวกับ Protected API โดยอัตโนมัติ

ใน Workshop นี้ เราจัดการ `401` จาก `/api/admin/summary` ซึ่งเป็น Protected API ที่ต้องมี Session อยู่ก่อน

### `403` ไม่ใช่ Logout

`403` บอกว่า Server รู้จักผู้ใช้ แต่ผู้ใช้ไม่มีสิทธิ์ทำงานนั้น การล้าง User จะทำให้ความหมายของ Authentication และ Authorization ปนกัน

### Network Error ไม่พิสูจน์ว่า Session หมด

Browser อาจ Offline, Backend อาจล่ม หรือ Proxy อาจมีปัญหา ถ้าล้าง User ทันที ผู้ใช้จะถูก Logout ทั้งที่ Session อาจยังใช้ได้

### ปุ่ม Reload เป็นเครื่องมือเรียนรู้

ในระบบจริงอาจใช้ Route Loader, Query Library, Polling, Visibility Event หรือ Centralized API Client แต่ Workshop นี้ใช้ Counter เพื่อให้เห็น Dependency และ Error Flow ชัดเจน

---

## 11. Workshop Challenge

### Main Challenge

ทำให้หน้า Admin รับมือ Session Expiration ได้ครบ:

- [ ] สร้าง `ApiHttpError.ts`
- [ ] เก็บ `status` และตั้ง `name` เป็น `ApiHttpError`
- [ ] แยก `401`, `403` และ Error อื่นใน `adminService.ts`
- [ ] เพิ่ม `sessionExpired: () => void` ใน Store
- [ ] ล้าง `user` และเปลี่ยน `authStatus` เป็น `unauthenticated`
- [ ] ตรวจ `ApiHttpError` ใน `AdminPage`
- [ ] เรียก `sessionExpired()` เฉพาะ Protected API ที่ตอบ `401`
- [ ] เพิ่ม `refreshKey` และปุ่ม Reload
- [ ] Cleanup Effect และใส่ Dependencies ครบ
- [ ] ทดสอบ `200`, `401`, `403` และ Network Error

### Challenge A: เพิ่ม Loading State สำหรับ Summary

เพิ่ม `summaryLoading` เพื่อ Disable ปุ่มระหว่าง Request และแยก Loading ออกจากกรณีที่ไม่มีข้อมูล

### Challenge B: เพิ่มปุ่ม Retry

เมื่อเกิด Network Error ให้ผู้ใช้ลองใหม่ได้โดยไม่ต้อง Refresh ทั้งหน้า

### Challenge C: Abort Request

เปลี่ยนจาก `ignore` เป็น `AbortController` เพื่อยกเลิก Fetch เมื่อ Effect Cleanup และเปรียบเทียบข้อดีข้อเสียของสองแนวทาง

---

## 12. คำถามทบทวน

<details>
<summary><strong>1. ถ้า Zustand บอกว่า authenticated แต่ Protected API ตอบ 401 ควรเชื่อฝั่งไหน?</strong></summary>

เชื่อ Backend เพราะเป็นผู้ตรวจ Session ปัจจุบันจริง ส่วน Zustand เก็บเพียง Snapshot ล่าสุดที่ Client เคยรู้

</details>

<details>
<summary><strong>2. ทำไม 403 จึงไม่ควรเรียก sessionExpired()?</strong></summary>

เพราะ `403` หมายถึง Request ผ่าน Authentication แล้ว แต่ผู้ใช้ไม่มี Permission สำหรับ Resource นั้น การล้าง User จะทำให้ Authentication กับ Authorization ปนกัน

</details>

<details>
<summary><strong>3. sessionExpired() ต่างจาก logout() อย่างไร?</strong></summary>

`sessionExpired()` เปลี่ยน Client State ทันทีและคืน `void` ส่วน `logout()` เรียก Backend เพื่อทำลาย Session จึงเป็น Async และคืน `Promise<void>`

</details>

<details>
<summary><strong>4. ทำไมไม่ตรวจ Error จากข้อความว่า “Session expired”?</strong></summary>

ข้อความอาจเปลี่ยน แปลภาษา หรือซ้ำกับ Error อื่นได้ การตรวจจาก Class และ HTTP Status เป็นข้อมูลเชิงโครงสร้างที่เสถียรกว่า

</details>

<details>
<summary><strong>5. ตัวแปร ignore ใน Effect ช่วยอะไร?</strong></summary>

ช่วยไม่ให้ Promise ของ Effect ที่ Cleanup แล้วอัปเดต Local State ของ Component แต่ไม่ได้ยกเลิก Network Request จริง

</details>

<details>
<summary><strong>6. ทำไมต้องล้าง summary และ error ก่อน Request ใหม่?</strong></summary>

เพื่อไม่ให้ UI แสดงข้อมูลหรือข้อความผิดพลาดจาก Request ครั้งก่อนระหว่างที่กำลังโหลดผลครั้งใหม่

</details>

---

## สิ่งที่ต้องส่งก่อนขึ้น Workshop ถัดไป

- `src/services/ApiHttpError.ts`
- `src/services/adminService.ts`
- `src/stores/useAuthStore.ts`
- `src/pages/AdminPage.tsx`
- ผลทดสอบ `200`, `401`, `403` และ Network Error เท่าที่ทดลองได้
- คำตอบคำถามทบทวนข้อ 1–3 ด้วยความเข้าใจของตัวเอง

---

## เตรียมพร้อมสำหรับ Workshop ถัดไป

Workshop 07.4.2 จะต่อยอดไปที่ **Race Conditions** เมื่อ Async Request หลายตัวตอบกลับไม่เรียงตามลำดับที่ส่ง และ State ล่าสุดอาจถูก Response เก่าเขียนทับ

แนวคิดที่ควรจำก่อนขึ้นบทถัดไป:

```text
HTTP Status บอกประเภทของผลลัพธ์
Typed Error ส่งข้อมูลข้าม Layer
Zustand ซิงก์ Global Auth State
Router ตอบสนองต่อ State ใหม่
```

---

## แหล่งข้อมูลเพิ่มเติม

- [MDN: HTTP 401 Unauthorized](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/401)
- [MDN: HTTP 403 Forbidden](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/403)
- [React: useEffect](https://react.dev/reference/react/useEffect)
- [Express: Session Middleware](https://expressjs.com/en/resources/middleware/session/)
- [Zustand: Updating State](https://zustand.docs.pmnd.rs/guides/updating-state)

### ไฟล์ภาพและ Diagram

- [Hero: Session Expired During Use](../../../assets-repo/images/workshop07-04a-session-expired-hero.png)
- [Flowchart: Stale Client Session](../../../assets-repo/diagrams/workshop07-04a-stale-session-flow.mmd)
- [Flowchart: HTTP Status Handling](../../../assets-repo/diagrams/workshop07-04a-status-handling.mmd)
- [Sequence: Session Expiry Recovery](../../../assets-repo/diagrams/workshop07-04a-session-expiry-sequence.mmd)

Mermaid แสดงเป็นแผนภาพบน GitHub และ Markdown Viewer ที่รองรับ ส่วนไฟล์ `.mmd` เก็บต้นฉบับไว้ใน `assets-repo` สำหรับแก้ไขหรือ Export ต่อ

---

<div align="center">

  **ถัดไป:** Workshop 07.4.2 — Race Conditions

  [← Workshop 07.3.4](../workshop07-03d-backend_auth_middleware/README.md) · [กลับสู่หน้าหลัก](../../../README.md)

</div>
