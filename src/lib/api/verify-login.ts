import type {SessionUser,SessionProfile} from "./browser-session";

type SessionTransport={
 login(email:string,password:string):Promise<SessionUser>;
 profile():Promise<SessionProfile>;
};

// Successful login response alone does not prove the browser can read its own session.
export async function verifyLogin(client:SessionTransport,email:string,password:string):Promise<SessionProfile>{
 const login=await client.login(email,password);
 const profile=await client.profile();
 if(profile.id!==login.id||profile.email!==login.email)throw new Error("Session identity mismatch");
 return profile;
}
