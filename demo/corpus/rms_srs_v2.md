# Software Requirements Specification — Recruitment Management System (RMS v2.0 Baseline)

## 3.1 Account Authentication & Session Security [UC04 | FR01 | BR15, BR18]

### Auth.Register — Đăng ký tài khoản [UC04 | FR01 | BR15, BR18]
- Hệ thống phải cho phép khách đăng ký bằng email (trim + lowercase, tối đa 254 ký tự, duy nhất toàn hệ thống theo BR15), họ tên (`account.full_name`: 1–120 ký tự Unicode NFC), mật khẩu (`account.password`: tối thiểu 8 ký tự, tối đa 72 bytes UTF-8 cho BCrypt, không trim, không NFC theo BR18) và chọn vai trò thuộc allowlist `{CANDIDATE, RECRUITER}`.
- Nếu email đã tồn tại (`Auth.Register.Dup`), hệ thống vẫn trả HTTP `202` chung để tránh dò tài khoản, không ghi đè user hiện có và tạo `CandidateProfile` đồng thời nếu có role `CANDIDATE`.

### Auth.Verify & Auth.Login — Xác minh email & Đăng nhập [UC04 | FR01 | BR15, BR20]
- Token xác minh `VERIFY_EMAIL` lưu dạng hash có hạn dùng; khi xác minh hợp lệ thì cập nhật `consumed_at` và `email_verified_at` trong cùng transaction.
- Đăng nhập xác thực mật khẩu bằng BCrypt ngoài transaction DB, kiểm tra trạng thái user `ACTIVE` dưới khóa rồi tạo `AuthSession` (HttpOnly + SameSite cookie) + CSRF token mới.
- Nếu tài khoản ở trạng thái `LOCKED`, hệ thống phải từ chối đăng nhập (`401`/`403`) và mọi request đang giữ session cũ bị chặn ngay ở guard kế tiếp.

### Auth.PasswordReset — Đặt lại mật khẩu & Thu hồi phiên [UC04 | FR01 | BR15]
- Khi người dùng đặt lại mật khẩu bằng token `RESET_PASSWORD` hợp lệ (dùng 1 lần), hệ thống phải tiêu thụ token, cập nhật `password_hash` mới và thu hồi toàn bộ `AuthSession` đang mở trong một transaction.

## 3.2 Company Management, Membership & System Administration [UC10, UC11 | FR02, FR15 | BR01, BR05, BR15, BR16, BR20]

### Company.Create & Membership — Tạo doanh nghiệp & Bảo vệ OWNER cuối [UC11 | FR02 | BR01, BR05, BR15]
- Tài khoản có role `RECRUITER` đã xác minh email được tạo doanh nghiệp trạng thái `PENDING` với `company.tax_code` (1–50 ký tự, trim + uppercase, duy nhất toàn hệ thống) và tự động nhận membership `OWNER`.
- Chỉ `OWNER` của doanh nghiệp đang vận hành mới được thêm thành viên theo allowlist `{OWNER, RECRUITER, INTERVIEWER}`; cấm thêm ứng viên đang có hồ sơ chưa kết thúc tại chính công ty đó (BR05).
- Hệ thống phải bảo đảm mọi thao tác thay đổi membership không làm mất `OWNER` hoạt động cuối cùng của doanh nghiệp (`409` theo BR15).

### Admin.Moderation — Duyệt/Đình chỉ doanh nghiệp & Khóa tài khoản [UC10 | FR15 | BR15, BR16, BR20]
- Chỉ `ADMIN` mới được duyệt (`APPROVED`), từ chối (`REJECTED`) hoặc đình chỉ (`SUSPENDED`) doanh nghiệp kèm lý do và version; mọi thao tác ghi `AuditLog` append-only.
- Khi doanh nghiệp bị `SUSPENDED` (BR16), tin của công ty bị ẩn khỏi tìm kiếm công khai, ngừng nhận hồ sơ/công bố tin/xếp lịch mới nhưng vẫn giữ dữ liệu cũ cho ứng viên theo dõi và rút.
- `ADMIN` có thể khóa user (`LOCKED`) kèm lý do, thu hồi ngay mọi `AuthSession` và phát sự kiện thu hồi quyền phòng Jitsi; hệ thống chặn khóa `ADMIN` khả dụng cuối cùng.

## 3.3 Job Posting, Public Search & Saved Jobs [UC01, UC05, UC14 | FR03, FR04, FR13 | BR01, BR02, BR03, BR04]

### Job.Publish & Job.Lifecycle — Công bố, sửa & đóng tin tuyển dụng [UC01 | FR03 | BR02, BR03, BR04, BR18]
- Bản nháp `DRAFT` không bao giờ xuất hiện trong API tìm kiếm công khai.
- Khi công bố `PUBLISHED` (BR03), bắt buộc kiểm tra: `job.title` (10–150 ký tự code point NFC), `job.description` (100–10000 ký tự), `job.location` (1–255 ký tự, bắt buộc kể cả `REMOTE`), `job.headcount` (số nguyên `1–100`), `job.job_type` (`FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERNSHIP`), `job.workplace_mode` (`ON_SITE`, `HYBRID`, `REMOTE`), lương cùng `NULL` hoặc `0 <= salary_min <= salary_max` kèm `currency` (`VND` hoặc `USD`), và `job.deadline > DB time` (BR02).
- Sửa tin `PUBLISHED` kiểm tra optimistic `version`; đóng tin `CLOSED` cần lý do, không tự động hủy hồ sơ cũ và cấm mở lại tin đã `CLOSED` (BR04).

### Job.Search & Job.Save — Tìm kiếm công khai & Lưu tin quan tâm [UC05, UC14 | FR04, FR13 | BR02, BR04]
- API tìm kiếm công khai nhận `keyword` (<= 200 ký tự), `location`, `skillIds`, `jobType`, `workplaceMode`, `pageSize` từ `1–50`; chỉ trả tin `PUBLISHED` còn hạn thuộc công ty `APPROVED` có `OWNER` khả dụng.
- Ứng viên đã đăng nhập lưu tin (`PUT /api/saved-jobs/:jobId` idempotent trả `204`) hoặc bỏ lưu (`DELETE /api/saved-jobs/:jobId` idempotent trả `204`) vào bảng `saved_job` duy nhất cặp `(candidate_id, job_id)`. Nếu tin bị đóng vẫn giữ trong danh sách nhưng hiển thị nhãn ngừng nhận.

## 3.4 Candidate Profile & Immutable CV Warehouse [UC06, UC12 | FR05 | BR06, BR07, BR18]

### Profile.Update — Cập nhật hồ sơ ứng viên & Snapshot bất biến [UC12 | FR05 | BR07, BR18]
- Ứng viên cập nhật `fullName` (1–120), `phone` (<= 20 ký tự, tùy chọn), `headline` (<= 160), `summary`, `location` (<= 160) và `skillIds` dưới kiểm tra optimistic `version`.
- Cập nhật profile tuyệt đối không làm thay đổi `candidate_snapshot` và `original_cv_version_id` của các hồ sơ đã nộp trước đó (BR07, DI-1).

### CV.Validate — Kiểm tra tệp CV PDF khi tải lên [UC06 | FR05 | BR06, BR18]
- Hệ thống kiểm tra tên tệp `cv.original_name` (1–255 Unicode code points theo BR18, bắt buộc đuôi `.pdf`), MIME type `application/pdf`, magic bytes đầu tệp `%PDF-`, và kích thước `1 <= size_bytes <= 10485760` bytes (tối đa `10 MiB`).
- Từ chối tệp `0 byte` (`415`), tệp sai đuôi `.docx`/MIME/magic bytes (`415`), tệp vượt quá `10.485.760 bytes` (`10 MiB + 1 B` → `413`), và PDF hỏng cấu trúc hoặc mã hóa `/Encrypt` (`422`).
- Nếu bộ quét virus/an toàn gặp lỗi kỹ thuật (`TECHNICAL_FAILURE`), giữ tệp ở trạng thái `QUARANTINED` (`503`) và không đánh dấu nhầm thành `READY` hay `MALWARE`. Chỉ tệp sạch mới chuyển sang `READY`.

### CV.Quota & CV.Delete — Giới hạn 20 phiên bản CV & Xóa mềm an toàn [UC06 | FR05 | BR06, BR07]
- Khi khởi tạo upload (`CV.UploadInit`), hệ thống khóa user và đếm số bản CV chưa `DELETED`; tối đa `20` bản CV đang hoạt động mỗi ứng viên (biên `19` hợp lệ, bản thứ `21` khi đã có `20` bản bị từ chối `409`).
- Mỗi lần upload sinh `id` và `version_no` mới bất biến (`UPLOAD_INIT`, `QUARANTINED`, `READY`, `REJECTED`, `DELETE_PENDING`, `DELETED`), không ghi đè bản cũ.
- Ứng viên chỉ được xóa mềm (`204`) các bản CV không đang được `Application`, `ApplicationHistory` hoặc `CvChangeRequest` tham chiếu; xóa CV đang tham chiếu bị chặn `409` (BR07).
- Bảo mật kiểm quyền sở hữu & trạng thái `PENDING_UPLOAD` trước khi đọc tối đa `10 MiB` vào RAM; tải xuống qua signed URL có TTL giới hạn `<= 300 giây`, chặn truy cập chéo công ty (`404`).

## 3.5 Application Submission, CV Replacement, Review & Withdrawal [UC02, UC06, UC07 | FR06, FR07, FR08 | BR02, BR05, BR07, BR08, BR09]

### App.Submit — Nộp hồ sơ ứng tuyển, Idempotency & Chống tự ứng tuyển [UC02 | FR06 | BR02, BR05, BR07]
- Ứng viên chọn CV trạng thái `READY` thuộc sở hữu mình, nhập `cover_letter` (0–3000 ký tự, tùy chọn) và gửi kèm header `Idempotency-Key`.
- Kiểm tra tin `PUBLISHED` còn hạn (`DB time < deadline`, chạm đúng deadline bị từ chối), duy nhất 1 hồ sơ cho mỗi cặp `(candidate_id, job_id)` kể cả khi đã `REJECTED`/`WITHDRAWN` (nộp trùng bằng `Idempotency-Key` khác trả `409`, lặp lại cùng `Idempotency-Key` trả lại đúng hồ sơ ban đầu).
- Cấm thành viên đang là membership `ACTIVE` của doanh nghiệp tự ứng tuyển tin của chính công ty đó (`409` theo BR05).
- Trong cùng ACID transaction: tạo `Application` trạng thái `SUBMITTED`, đặt `original_cv_version_id = current_cv_version_id = cvId`, chụp `candidate_snapshot`, ghi `ApplicationHistory`, `OutboxEvent` và `IdempotencyRecord`.

### App.ChangeCV — Thay CV trực tiếp ở SUBMITTED & Đề nghị ở SCREENING [UC06 | FR07 | BR08]
- Quy tắc `decideCvChangeRequest` (BR08):
  - Khi hồ sơ ở trạng thái `SUBMITTED`: ứng viên được thay trực tiếp (`DIRECT_REPLACE`) sang CV `READY` khác thuộc sở hữu mình; cập nhật `current_cv_version_id`, tăng `version + 1`, giữ nguyên `original_cv_version_id`.
  - Khi hồ sơ ở trạng thái `SCREENING`: tạo tối đa `1` đề nghị `CvChangeRequest` trạng thái `PENDING` (`CREATE_REQUEST`), giữ nguyên `current_cv_version_id` và `version` cho tới khi Recruiter duyệt.
  - Từ chối `409` (`STATE_CONFLICT`) nếu hồ sơ ở trạng thái khác (`SHORTLISTED`, `INTERVIEW_SCHEDULED`, `INTERVIEWED`, `HIRED`, `REJECTED`, `WITHDRAWN`), nếu chọn trùng `currentCvVersionId`, hoặc nếu đã có yêu cầu `PENDING`.
  - Từ chối `404` nếu CV không thuộc ứng viên; từ chối `409` (`VERSION_CONFLICT`) nếu `expectedVersion != application.version`; từ chối `400` (`VALIDATION_FAILED`) nếu `expectedVersion < 0` (biên hợp lệ nhỏ nhất `version = 0`).
- Recruiter đúng công ty duyệt `APPROVE` (đổi `current_cv_version_id`, ghi `ApplicationHistory` và `OutboxEvent`) hoặc `REJECT` (bắt buộc nhập lý do, lý do rỗng trả `400`, giữ nguyên CV cũ) dưới kiểm tra `applicationVersion` và `requestVersion`.

### App.Review & App.Withdraw — Xét duyệt đúng cạnh & Rút hồ sơ [UC07 | FR08 | BR09]
- Vòng đời hồ sơ: `SUBMITTED -> SCREENING -> SHORTLISTED -> INTERVIEW_SCHEDULED -> INTERVIEWED -> HIRED/REJECTED` (hoặc `WITHDRAWN` từ mọi trạng thái chưa kết thúc).
- Endpoint `review` chỉ cho phép Recruiter đúng công ty chuyển `SUBMITTED -> SCREENING` hoặc `SCREENING -> SHORTLISTED` dưới kiểm tra `version`; cấm nhảy cóc `SUBMITTED -> SHORTLISTED` (`409`) hoặc `SUBMITTED -> HIRED` (`400`/`409`) vì `HIRED`/`REJECTED` chỉ được công bố qua UC09 (BR09).
- Khi ứng viên rút hồ sơ (`WITHDRAWN`), trong cùng transaction hệ thống khóa phạm vi liên quan, hủy toàn bộ lịch phỏng vấn `PROPOSED`/`CONFIRMED`, giải phóng `interview_reservation` và hủy đề nghị đổi CV `PENDING`; hồ sơ `WITHDRAWN` không thể mở lại hay nộp lại cùng tin (`409`).

## 3.6 Interview Scheduling & Online Video Room [UC03, UC08 | FR09, FR10 | BR10, BR11, BR12, BR16]

### Interview.Propose & Confirm — Đặt lịch & Chống trùng slot [UC08 | FR09 | BR10, BR11]
- Khi hồ sơ ở `SHORTLISTED` hoặc `INTERVIEW_SCHEDULED`, Recruiter đề xuất lịch `PROPOSED` với `start_at > now`, thời lượng `15–120 phút` (chặn biên `14 phút` và `121 phút` trả `400`, chấp nhận `15` và `120 phút`), gồm đúng `1` ứng viên và `1–10` interviewer khác ứng viên (BR10). `PROPOSED` chưa giữ chỗ.
- Nếu bất kỳ participant nào `DECLINED`, lịch chuyển `DECLINED`. Khi participant cuối cùng `ACCEPTED`, hệ thống khóa tất cả participant, kiểm tra trùng khoảng `[start_at, end_at)` qua PostgreSQL `EXCLUDE USING gist` (cho phép lịch nối tiếp `[10:00, 11:00)` và `[11:00, 12:00)`). Nếu trùng giờ trả `409` và rollback toàn bộ; hợp lệ thì tạo `interview_reservation`, chuyển `CONFIRMED` và cập nhật hồ sơ sang `INTERVIEW_SCHEDULED`.

### Interview.Reschedule, Cancel & JoinRoom — Đổi/Hủy lịch & Vào phòng Jitsi [UC03, UC08 | FR09, FR10 | BR11, BR12]
- Đổi lịch `CONFIRMED` tạo lịch `PROPOSED` mới trỏ `replaces_interview_id`; slot cũ chỉ được giải phóng nguyên tử khi lịch mới chuyển `CONFIRMED` (BR11). Hủy lịch `CONFIRMED` cuối cùng (chưa có vòng `COMPLETED`/`NO_SHOW`) sẽ lùi hồ sơ về `SHORTLISTED`.
- Vào phòng video (`POST /api/interviews/:id/join`, BR12): chỉ participant hợp lệ của lịch `CONFIRMED` trong cửa sổ thời gian `[start_at - 10 phút, end_at + 30 phút)` (biên đầu bao gồm, biên cuối không bao gồm) mới được cấp token Jitsi có `TTL <= 5 phút` (300 giây) và không vượt quá cuối cửa sổ (`ttlSeconds >= 1`). Truy cập ngoài cửa sổ trả `409 TIME_CONFLICT`; người ngoài hoặc user `LOCKED` trả `403`/`404`.

## 3.7 Evaluation, Result Publication, Notifications & Cohort Statistics [UC09, UC13, UC15, UC16 | FR11, FR12, FR14 | BR09, BR13, BR14, BR17, BR19]

### Eval.Attendance, Scorecard & Complete — Điểm danh, Phiếu 1–5 & Hoàn tất [UC13 | FR11 | BR13, BR14]
- Sau `end_at`, Recruiter ghi nhận `attendance` (`UNKNOWN`, `ATTENDED`, `ABSENT` — nếu `ABSENT` bắt buộc nhập lý do, thiếu lý do trả `400`).
- Chỉ interviewer được phân công có `attendance = ATTENDED` mới được ghi/sửa phiếu đánh giá gồm 3 điểm nguyên `1–5` (`technical`, `communication`, `fit` — chặn biên `0` và `6`), `recommendation` (`HIRE`, `HOLD`, `REJECT`) và `internal_note` (`1–5000` ký tự) trước khi lịch `COMPLETED` (BR13).
- Chuyển `COMPLETED` khi ứng viên `ATTENDED`, `>= 1` interviewer `ATTENDED`, không còn `UNKNOWN` và mọi interviewer `ATTENDED` đã nộp phiếu. Chuyển `NO_SHOW` chỉ thực hiện từ `end_at + 30 phút` khi ứng viên hoặc tất cả interviewer `ABSENT` (BR14).

### Result.Publish, Notifications & Cohort Statistics [UC09, UC15, UC16 | FR12, FR14 | BR09, BR13, BR17, BR19]
- Công bố `HIRED` chỉ hợp lệ từ trạng thái `INTERVIEWED`; công bố `REJECTED` bắt buộc có lý do nội bộ; `publicMessage` dài `1–3000` ký tự. Bảo mật tuyệt đối: ứng viên không bao giờ thấy điểm `1–5`, `recommendation` hay `internal_note` qua API/DTO/email (BR13, SEC-3).
- Thông báo phân trang theo chủ sở hữu, đếm `unread_count`, đánh dấu đã đọc (`read_at` chỉ gán lần đầu, idempotent), chặn đọc thông báo người khác (`403`/`404`, BR17).
- Thống kê cohort (`GET /api/statistics`, BR19): khoảng `[from, to)` với `from < to` và độ rộng tối đa `366 ngày` (367 ngày trả `400`); mỗi hồ sơ chỉ đếm tối đa `1` lần cho mỗi mốc; tỷ lệ có mẫu số `= 0` phải trả `null` (hiển thị `—`).
