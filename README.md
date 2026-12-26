# device-loan-web
React web application for the university device loan system.

## Local catalogue

Open the API and web projects in separate Dev Containers. In a terminal on
the host, run `docker ps` to find their names. Create the network once and
connect each container again if you rebuild it. Replace the names in brackets.

```bash
docker network create device-loan-dev
docker network connect --alias device-loan-api device-loan-dev <api-container>
docker network connect device-loan-dev <web-container>
docker network inspect device-loan-dev
```

Follow the API README to set up Cosmos DB and sign in to Azure. In the API
container, use its IPv4 address from the network inspection above, without
the subnet suffix (e.g. omit `/16`).

```bash
npm ci
npm run build
RESERVATIONS_LOCAL_TEST=1 func start --address <api-network-ip> --port 7071
```

The flag enables local reservation requests. Clicking Reserve as a student
creates a booking in the development database. Refresh the page to check
that the reservation is still visible. Before collection and within 48 hours,
select Cancel reservation and confirm. Check that the device is available
again. Omit the flag for read-only catalogue testing.

In the web container, run:

```bash
npm ci
npm run dev
```

Open http://localhost:5173. Vite forwards `/api/models` and
`/api/reservations` to the API over
the Docker network. To check the connection from the web container, run
`curl -i http://device-loan-api:7071/api/models`.

## Login and logout

The catalogue is public. To enable login, create `.env.local` in the project
root and restart Vite. Use the domain and client ID of Device Loan Web and
the identifier of Device Loan API.

```dotenv
VITE_AUTH0_DOMAIN=<tenant>.us.auth0.com
VITE_AUTH0_CLIENT_ID=<web-client-id>
VITE_AUTH0_AUDIENCE=https://device-loan-api.example.com
```

These values are visible in the browser. Never put a client secret here.
In Auth0, add `http://localhost:5173` to the application's allowed callback
URLs, logout URLs and web origins. Log in with a test account and check
that your name appears. Log out and check that the catalogue is still visible.

The Auth0 SDK uses sessionStorage so a page refresh in the same tab keeps
the login while the tokens are valid. Scripts running on the same origin
can read this storage, so avoid untrusted scripts. Refresh the page after
login to check your account, then log out and refresh again to check that
you are signed out.

The header reads the role from the ID token. In the Auth0 Post Login Action
`Add device loan roles`, send the same roles array to both tokens after
handling the first login. For example, with the final array named `roles`:

```js
api.accessToken.setCustomClaim(`${audience}/roles`, roles);
api.idToken.setCustomClaim(`${audience}/roles`, roles);
```

Sign out and log in again to check the label. The API checks the access
token and permissions independently.

## Student history

Log in as a student and check My reservations and loans below the catalogue.
The latest booking appears first. After cancelling a booking, check that its
status changes to Cancelled without refreshing the page. Staff and visitors
should not see this section.

## Staff history

Log in as staff to see All reservations and loans below the catalogue.
Each entry includes the student and device IDs. Loans past their return
date are marked Overdue. Refresh the page to see the latest records.
