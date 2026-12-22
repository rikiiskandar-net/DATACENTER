# AI Action Center Claim Guard

The Action Center audit event now treats the optional JWT email claim as nullable. Authorization and ownership checks continue to rely on the authenticated user ID; email is only optional audit metadata.
