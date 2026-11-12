# Architecture rules

- Keep the development MCP client separate from the operational assistant; development tools can change code, data and publication state.
- Gate operational AI data access on verified server-side account/company authorization; invoice company text is not a tenant boundary.
- Integrate local execution through a separately provisioned outbound worker, only after verifying the installed runtime API and restricted capabilities; a hosted Vite application cannot reach the owner's loopback server.
- Keep assistant features additive and preserve existing operational workflows; the integration must not silently complete unrelated purchasing phases.