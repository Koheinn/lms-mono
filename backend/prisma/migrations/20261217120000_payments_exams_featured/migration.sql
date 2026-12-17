-- Additive: featured instructor profile, KPay payment requests, exams/proctoring.

-- CreateEnum
CREATE TYPE "PaymentRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "ExamQuestionType" AS ENUM ('MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER');
CREATE TYPE "ExamAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'INVALIDATED');
CREATE TYPE "ExamProctorEventType" AS ENUM ('FOCUS_LOSS', 'TAB_SWITCH', 'FULLSCREEN_EXIT', 'COPY_PASTE', 'RIGHT_CLICK', 'HEARTBEAT', 'MEETING_JOINED', 'OTHER');

-- AlterTable users
ALTER TABLE "users" ADD COLUMN "headline" TEXT;
ALTER TABLE "users" ADD COLUMN "bio" TEXT;
ALTER TABLE "users" ADD COLUMN "avatar_url" TEXT;
ALTER TABLE "users" ADD COLUMN "is_featured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "featured_order" INTEGER;

CREATE INDEX "users_is_featured_featured_order_idx" ON "users"("is_featured", "featured_order");

-- AlterTable instructor_applications
ALTER TABLE "instructor_applications" ADD COLUMN "specialty" TEXT NOT NULL DEFAULT '';
ALTER TABLE "instructor_applications" ADD COLUMN "years_experience" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "instructor_applications" ADD COLUMN "portfolio_url" TEXT;
ALTER TABLE "instructor_applications" ADD COLUMN "linkedin_url" TEXT;
ALTER TABLE "instructor_applications" ADD COLUMN "phone" TEXT;

-- AlterTable courses
ALTER TABLE "courses" ADD COLUMN "kpay_account_hint" TEXT;

-- AlterTable enrollments
ALTER TABLE "enrollments" ADD COLUMN "assigned_by_id" UUID;
ALTER TABLE "enrollments" ADD COLUMN "payment_request_id" UUID;

CREATE UNIQUE INDEX "enrollments_payment_request_id_key" ON "enrollments"("payment_request_id");
CREATE INDEX "enrollments_assigned_by_id_idx" ON "enrollments"("assigned_by_id");

-- CreateTable payment_requests
CREATE TABLE "payment_requests" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "screenshot_url" TEXT NOT NULL,
    "transaction_note" TEXT,
    "status" "PaymentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "review_notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "payment_requests_student_id_idx" ON "payment_requests"("student_id");
CREATE INDEX "payment_requests_course_id_idx" ON "payment_requests"("course_id");
CREATE INDEX "payment_requests_status_created_at_idx" ON "payment_requests"("status", "created_at");
CREATE INDEX "payment_requests_reviewed_by_id_idx" ON "payment_requests"("reviewed_by_id");

-- CreateTable exams
CREATE TABLE "exams" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "duration_minutes" INTEGER NOT NULL,
    "opens_at" TIMESTAMPTZ(3),
    "closes_at" TIMESTAMPTZ(3),
    "proctor_meeting_url" TEXT,
    "shuffle_questions" BOOLEAN NOT NULL DEFAULT true,
    "one_question_at_a_time" BOOLEAN NOT NULL DEFAULT true,
    "require_fullscreen" BOOLEAN NOT NULL DEFAULT true,
    "max_focus_losses" INTEGER NOT NULL DEFAULT 3,
    "max_attempts" INTEGER NOT NULL DEFAULT 1,
    "passing_score_percent" INTEGER NOT NULL DEFAULT 60,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "exams_course_id_idx" ON "exams"("course_id");
CREATE INDEX "exams_is_published_idx" ON "exams"("is_published");

CREATE TABLE "exam_questions" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "type" "ExamQuestionType" NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" JSONB,
    "correct_answer" JSONB NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 1,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exam_questions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "exam_questions_exam_id_position_key" ON "exam_questions"("exam_id", "position");
CREATE INDEX "exam_questions_exam_id_idx" ON "exam_questions"("exam_id");

CREATE TABLE "exam_attempts" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "status" "ExamAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "score_percent" DECIMAL(5,2),
    "focus_loss_count" INTEGER NOT NULL DEFAULT 0,
    "tab_switch_count" INTEGER NOT NULL DEFAULT 0,
    "fullscreen_exit_count" INTEGER NOT NULL DEFAULT 0,
    "question_order" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "exam_attempts_exam_id_student_id_idx" ON "exam_attempts"("exam_id", "student_id");
CREATE INDEX "exam_attempts_enrollment_id_idx" ON "exam_attempts"("enrollment_id");
CREATE INDEX "exam_attempts_status_idx" ON "exam_attempts"("status");

CREATE TABLE "exam_answers" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "response" JSONB NOT NULL,
    "is_correct" BOOLEAN,
    "points_earned" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exam_answers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "exam_answers_attempt_id_question_id_key" ON "exam_answers"("attempt_id", "question_id");
CREATE INDEX "exam_answers_question_id_idx" ON "exam_answers"("question_id");

CREATE TABLE "exam_proctor_events" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "type" "ExamProctorEventType" NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_proctor_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "exam_proctor_events_attempt_id_created_at_idx" ON "exam_proctor_events"("attempt_id", "created_at");
CREATE INDEX "exam_proctor_events_type_idx" ON "exam_proctor_events"("type");

-- FKs
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_payment_request_id_fkey" FOREIGN KEY ("payment_request_id") REFERENCES "payment_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "exams" ADD CONSTRAINT "exams_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_answers" ADD CONSTRAINT "exam_answers_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_answers" ADD CONSTRAINT "exam_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_proctor_events" ADD CONSTRAINT "exam_proctor_events_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
