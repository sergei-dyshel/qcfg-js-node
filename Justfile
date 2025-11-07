import? '../../node_modules/@sergei-dyshel/eslint-config/export.just'
import? './node_modules/@sergei-dyshel/eslint-config/export.just'

import? '../../node_modules/@sergei-dyshel/prettier-config/export.just'
import? './node_modules/@sergei-dyshel/prettier-config/export.just'

import? '../../node_modules/@sergei-dyshel/typescript/export.just'
import? './node_modules/@sergei-dyshel/typescript/export.just'

import? '../../export.just'

import './export.just'

_default:
    just --list


build-build-cmd:
    tsx src/tools/build-cmd/main.ts src/tools/build-cmd/main.ts

build-qcfg-build:
    tsx src/tools/qcfg-build.ts build src/tools/qcfg-build.ts

build-prerequisites: build-qcfg-build
    npx qcfg-build build src/tools/qcfg-resolve-package.ts

gen-config-schema:
    qcfg-build run src/tools/config.ts schema >config.schema.json
    prettier --write config.schema.json

build: build-build-cmd build-qcfg-build gen-config-schema
    qcfg-build build src/tools/* src/cmd/*
