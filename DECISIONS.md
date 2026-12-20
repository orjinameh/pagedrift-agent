# DECISIONS.md

## Stack

- **Framework**: Next.js (App Router) + TypeScript
- **Database**: MongoDB (Atlas for the long run, a local in-memory Mongo for clean clones)
- **Long-run execution**: Separate Node script, not inside the Next server
- **UI design reference**: docs/inspi

## Database

- Short-term / hackathon: local in-memory MongoDB
- Long-term: MongoDB Atlas

## Execution model

- The Next.js server handles the UI and API routes
- A separate Node script performs the unattended long-run checks
- No pagination logic lives inside the Next server's request cycle