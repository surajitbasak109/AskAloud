---
title: "Interview Job Application Questions and Answers"
author: "Surajit Basak"
date: "2026-12-17"
language: "en"
description: "An Interview Job Application Offer Q&A conversation"
---

<!-- Q -->
## How do you integrate OpenAI's API into a Laravel application? Walk through your implementation approach.

<!-- A -->

So, I'd start with the `openai-php/laravel` package. The API key goes in `.env`, so it stays on the server.

I wouldn't call OpenAI from the controller. I'd put it in a service class. That keeps things clean, and if we want to try Claude later, it's much easier to switch.

For the actual call, I'd use the Responses API. I'd send the prompt and get the text back. Simple enough.

The tricky part is that these calls can be slow. So for heavier tasks, I'd push them to a queue with Redis. For chat, I'd stream the response, so the user isn't just staring at a spinner.

Then I'd plan for failures. Timeouts, rate limits, retries with a bit of backoff. And a friendly fallback message if it still fails.

I'd also keep an eye on cost. Log the tokens, limit requests per user, and cache where it makes sense.

And for tests, I'd fake the OpenAI calls, so we're not paying every time the tests run.

<!-- Q -->
## Explain Laravel queues and jobs. How would you design a queue-based pipeline for processing AI model responses?

<!-- A -->
**Queues and jobs**

"A job is a class that holds one task. A queue is where jobs wait. A worker picks them up and runs them in the background. So the user doesn't wait for slow work.

In Laravel, the job implements `ShouldQueue`. I dispatch it, and `queue:work` processes it. For the queue, I can use Redis, the database or SQS."

**My pipeline design**

"First, the request comes in. I validate it, save it as `pending`, dispatch a job and return the ID right away.

Next, the worker picks up the job and calls the model through a service class. I'd give AI jobs their own queue, so they don't block emails or other work.

Then I check the response. If I expect JSON, I validate it. After that, I save it and mark it `completed`.

Finally, I notify the frontend, using Laravel Reverb or simple polling.

For failures, I set retries, backoff and a timeout. The queue's `retry_after` should be longer than the job timeout. Otherwise, the same job can run twice.

If we hit a rate limit, I release the job and try later. If all retries fail, the `failed` method marks it as `failed`.

I also make the job safe to repeat. If the result is already saved, it just stops. That avoids paying twice.

And for monitoring, I'd use Horizon with Redis.

**Flow to remember:** Request → Save → Queue → Call AI → Validate → Store → Notify

**Likely follow-up:** "What if there are several steps?" Say: "I'd use job chaining for steps in order, and batches for jobs that can run in parallel.

<!-- Q -->
## How do you handle database transactions in Laravel to ensure data integrity during critical multi-step operations?

<!-- A -->
I wrap related writes in `DB::transaction()`. If everything works, Laravel commits. If an exception is thrown, it rolls everything back.

For example, when a contract is signed, I'd update the contract and create the pay cycle together. Either both are saved, or neither is.

If two requests can change the same record, I use `lockForUpdate()`. That makes the second request wait. For deadlocks, I can pass a retry count to the transaction.

I keep transactions short. I don't call external APIs inside them, like AI or payment services. Those calls are slow, and a rollback can't undo them.

If I need to dispatch a job, I use `afterCommit()`. So the worker never runs before the data is saved.

And I don't rely only on code. I add unique constraints and foreign keys, so the database protects the data too.

```php
DB::transaction(function () use ($id) {
    $contract = Contract::lockForUpdate()->findOrFail($id);

    if ($contract->status === 'signed') {
        return; // already processed
    }

    $contract->update(['status' => 'signed']);
    $contract->payCycles()->create([/* ... */]);
}, attempts: 3);
```

<!-- Q -->
## Describe your experience with Redis in a Laravel application — caching, sessions, queues, or pub/sub.

<!-- A -->
To be honest, I haven't used Redis deeply in production. On NOKHA, our stack used AWS SQS on the queue side. But I understand how I'd use Redis in Laravel.

For caching, I'd use `Cache::remember()` for data that's read often and changes rarely. I'd set an expiry and clear the key when the data changes.

For sessions, I'd set the session driver to Redis. That helps when the app runs on several servers, because they all share the same sessions.

For queues, I'd use Redis as the queue connection and monitor it with Horizon.

For pub/sub, I can publish an event and let another service listen. But it doesn't store messages. If the listener is offline, the message is lost. So for important work, I'd use a queue.

<!-- Q -->
## How do you approach unit and feature testing in Laravel? Describe your test structure for a recent project.

<!-- A -->
I use PHPUnit. **Unit tests** check one piece of logic, like a payout calculation. **Feature tests** check a full request: the route, auth, validation, response and database.

My structure is `tests/Unit` and `tests/Feature`, grouped by module. I use factories, `RefreshDatabase`, and fakes like `Queue::fake()` and `Http::fake()`, so tests never call real services.

On NOKHA, a Laravel 12 project, we used PHPUnit. The areas I'd test first there are permissions, data isolation between companies, and payout calculations. I follow Arrange, Act, Assert, and cover failure cases too.

<!-- Q -->
## How do you use Laravel Events and Listeners? Give an example of using them for an AI-triggered notification system.

<!-- A -->
An event says something happened. A listener reacts to it. This keeps my code loosely coupled, so I can add actions without changing the main logic.

For example, an AI job finishes analysing a lead. It fires AiResponseGenerated.

One listener saves an in-app notification. Another sends an email. A third logs token usage.

Slow listeners implement ShouldQueue, so they run in the background. For live updates, the event can broadcast through Reverb.

<!-- Q -->
## Walk me through your Git workflow in a team — branching strategy, code reviews, and deployment pipeline.

<!-- A -->
I create a short-lived feature branch, open a merge request, and merge only after code review and passing tests. On NOKHA, we used GitLab CI/CD, and my usual flow is to deploy to staging first, check it, then release to production.

<!-- Q -->
## How do you build and consume webhooks in Laravel? Describe signature verification and idempotency handling.

<!-- A -->
I verify each webhook's HMAC signature on the raw body with `hash_equals()`, store its event ID with a unique index to skip duplicates, then queue the work and return 200. When sending webhooks, I sign the payload, add an event ID and retry from a queued job.

<!-- Q -->
## How have you used vector embeddings (e.g., via OpenAI or Voyage) to build a semantic search or recommendation feature?

<!-- A -->
I haven't shipped an embeddings feature in production yet, but I'm studying how embeddings work through the book *Hands-On LLMs*. To build semantic search, I'd embed the content in chunks, store the vectors in pgvector or a vector database, embed the user's query, and return the closest matches by cosine similarity.

<!-- Q -->
## How do you handle long-running AI tasks in Laravel without timing out the HTTP request?

<!-- A -->
I dispatch the AI call to a queued job, immediately return a `202 Accepted` with a task ID, and let the frontend get the result by polling or through Laravel Reverb.

<!-- Q -->
## What are Laravel Policies and Gates? Describe a complex authorisation scenario you implemented with them.

<!-- A -->
Gates are simple checks for general actions and Policies group the rules for a model; on NOKHA I built role-based access where users needed both the right permission and the same organisation as the record, which is exactly the kind of rule a Policy handles.

<!-- Q -->
## How do you version a Laravel REST API? What strategy do you use to maintain backward compatibility?

<!-- A -->
**URL v1, v2**
I use /v1 URLs, add fields only, and deprecate gradually.