CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Task_title_trgm_idx" ON "Task" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Task_description_trgm_idx" ON "Task" USING gin ("description" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "TaskTag_name_trgm_idx" ON "TaskTag" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "TaskCategory_name_trgm_idx" ON "TaskCategory" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Subtask_title_trgm_idx" ON "Subtask" USING gin ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Note_title_trgm_idx" ON "Note" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Note_content_trgm_idx" ON "Note" USING gin ("content" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "NoteTag_name_trgm_idx" ON "NoteTag" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "NoteFolder_name_trgm_idx" ON "NoteFolder" USING gin ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Event_title_trgm_idx" ON "Event" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Event_description_trgm_idx" ON "Event" USING gin ("description" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Event_location_trgm_idx" ON "Event" USING gin ("location" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Goal_title_trgm_idx" ON "Goal" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "GoalMilestone_title_trgm_idx" ON "GoalMilestone" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Routine_name_trgm_idx" ON "Routine" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Routine_description_trgm_idx" ON "Routine" USING gin ("description" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Income_title_trgm_idx" ON "Income" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Expense_title_trgm_idx" ON "Expense" USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "FinanceAccount_name_trgm_idx" ON "FinanceAccount" USING gin ("name" gin_trgm_ops);
