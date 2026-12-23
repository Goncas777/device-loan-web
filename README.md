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
func start --address <api-network-ip> --port 7071
```

In the web container, run:

```bash
npm ci
npm run dev
```

Open http://localhost:5173. Vite forwards `/api/models` to the API over
the Docker network. To check the connection from the web container, run
`curl -i http://device-loan-api:7071/api/models`.
