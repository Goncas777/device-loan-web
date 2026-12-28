.PHONY: start install build test

start:
	npm run dev

install:
	npm ci

build:
	npm run build

test:
	npm test
