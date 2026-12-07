"use strict";

// Shapes Claude must return (structured outputs) and the stored question shape.
// Kept flat and simple: empty strings / arrays instead of optional fields, so the JSON schema
// stays within what structured outputs accept.

const { z } = require("zod");

const TableSchema = z.object({
  caption: z.string().describe("Table caption or empty string"),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string()))
});

const FigureFields = {
  table: z.array(TableSchema).describe("Tables the question needs, copied as data. Empty if none."),
  diagramSvg: z.string().describe("A simple self-contained inline <svg> for a figure the question depends on, or empty string. No scripts, links or external images."),
  figureNote: z.string().describe("Textbook figure label the question refers to (e.g. 'Fig. 6.17'), or empty string")
};

const ChapterMapSchema = z.object({
  exercises: z.array(z.object({
    heading: z.string().describe("Exactly as printed, e.g. 'EXERCISE 5.1' or 'Exercises'"),
    page: z.number().int().describe("Printed page number where the exercise starts, 0 if not printed"),
    questionRefs: z.array(z.string()).describe("Every question number in order, each sub-part separately, e.g. ['1', '2(i)', '2(ii)', '3']")
  })),
  topics: z.array(z.object({
    name: z.string().describe("Section or topic heading from the chapter"),
    summary: z.string().describe("One sentence on what the section covers"),
    questionCount: z.number().int().describe("How many distinct board-exam practice questions this section's content supports without repeating an idea (0 if none)")
  }))
});

const ExerciseQuestionSchema = z.object({
  ref: z.string().describe("Question number exactly as in the exercise, with sub-part, e.g. '2(ii)'"),
  question: z.string().describe("The question text exactly as printed in the textbook, including the sub-part's own text and any shared stem it needs"),
  isMultipleChoice: z.boolean().describe("True only if the textbook itself gives answer options"),
  options: z.array(z.string()).describe("The textbook's options in order when isMultipleChoice, else empty"),
  correct: z.string().describe("'A'-'D' for multiple choice, else empty string"),
  solutionSteps: z.array(z.string()).describe("Step-by-step worked solution a Class 10 student can follow, one step per entry"),
  finalAnswer: z.string().describe("The final answer in one line"),
  ...FigureFields
});

const ExerciseSetSchema = z.object({
  heading: z.string(),
  questions: z.array(ExerciseQuestionSchema)
});

const VerificationSchema = z.object({
  items: z.array(z.object({
    exercise: z.string().describe("Exercise heading as printed"),
    ref: z.string().describe("Question number with sub-part, e.g. '4(ii)'"),
    text: z.string().describe("The question text exactly as printed")
  }))
});

const POOL_TYPES = ["mcq", "assertion_reason", "very_short", "short", "long", "case_based"];
const MARKS = { mcq: 1, assertion_reason: 1, very_short: 2, short: 3, long: 5, case_based: 4 };

const PoolQuestionSchema = z.object({
  type: z.enum(POOL_TYPES),
  question: z.string().describe("Complete question text. For assertion_reason, include both statements. For case_based, include the passage and the sub-questions."),
  options: z.array(z.string()).describe("Exactly 4 options for mcq and assertion_reason, else empty"),
  correct: z.string().describe("'A'-'D' for mcq and assertion_reason, else empty string"),
  solutionSteps: z.array(z.string()),
  finalAnswer: z.string(),
  ...FigureFields
});

const PoolBatchSchema = z.object({
  questions: z.array(PoolQuestionSchema)
});

const AnswerCheckSchema = z.object({
  results: z.array(z.object({
    id: z.string(),
    agrees: z.boolean().describe("True if the stored answer and working are correct"),
    note: z.string().describe("If not, what is wrong and the correct answer; else empty")
  }))
});

module.exports = {
  ChapterMapSchema,
  ExerciseSetSchema,
  VerificationSchema,
  PoolBatchSchema,
  AnswerCheckSchema,
  POOL_TYPES,
  MARKS
};
